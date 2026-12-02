"""Checks the SDK against itself (spec.md is the source of truth):

- every example's manifest.json, source.json against the schemas;
- rules the schemas cannot express: files named in the manifest exist,
  the entry module exports what its extension points need (spec §6),
  dependency ranges are valid and resolvable among the examples (§7),
  at most one entry screen;
- UI samples: conformance/ui/valid/*.json pass, every case in
  conformance/ui/invalid/cases.json fails;
- bad manifests in this file fail;
- conformance/manifest_vectors.json: the same manifest and export verdicts
  the Rust tests of kmplug assert, so the two checkers cannot drift apart;
- the dependency resolution vectors (resolve.py).

Run: python conformance/check.py   (needs `jsonschema`)
"""
from __future__ import annotations

import copy
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

import jsonschema
from referencing import Registry, Resource

sys.path.insert(0, str(Path(__file__).parent))
import resolve  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SCHEMAS = {p.name: json.loads(p.read_text(encoding="utf-8")) for p in (ROOT / "schemas").glob("*.json")}
REGISTRY = Registry().with_resources((name, Resource.from_contents(s)) for name, s in SCHEMAS.items())
EXPORT = re.compile(r"^[ \t]*export[ \t]+(?:async[ \t]+)?(?:function\*?[ \t]*|const[ \t]+|let[ \t]+|var[ \t]+|class[ \t]+)([\w$]+)", re.M)
REEXPORT = re.compile(r"^[ \t]*export[ \t]*\{([^}]*)\}", re.M)
URL_PATTERN = re.compile(
    r"^(?P<scheme>https?)://(?P<wild>\*\.)?(?P<host>[a-z0-9-]+(?:\.[a-z0-9-]+)+)"
    r"(?::(?P<port>[0-9]+))?(?P<suffix>[/?][^#]*)?$"
)
HOST_LABEL = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")

errors: list[str] = []


def validator(name: str):
    schema = SCHEMAS[name]
    jsonschema.Draft202012Validator.check_schema(schema)
    return jsonschema.Draft202012Validator(schema, registry=REGISTRY, format_checker=jsonschema.FormatChecker())


MANIFEST = validator("manifest.schema.json")
SOURCE = validator("source.schema.json")
UI = validator("ui.schema.json")


def fail(where: str, msg: str) -> None:
    errors.append(f"{where}: {msg}")


def exported_names(js: str) -> set[str]:
    names = set(EXPORT.findall(js))
    for group in REEXPORT.findall(js):
        for part in group.split(","):
            part = part.strip()
            if part:
                names.add(part.split(" as ")[-1].strip())
    return names


def required_exports(m: dict) -> set[str]:
    c = m.get("contributes", {})
    need: set[str] = set()
    if "screens" in c or "panels" in c:
        need |= {"render", "onEvent"}
    if "librarySource" in c:
        caps = set(c["librarySource"]["capabilities"])
        need.add("details")
        for cap in caps & {"browse", "search", "download", "pushProgress", "pullProgress", "annotations"}:
            need.add(cap)
    if "contentSource" in c:
        need |= {"details", "chapters", "chapter"}
    simple = {
        "toolbarButtons": "onToolbar",
        "selectionActions": "onSelection",
        "highlighters": "highlight",
        "transforms": "transform",
        "exporters": "exportBook",
        "importers": "importFile",
        "translators": "translate",
        "jobs": "runJob",
    }
    need |= {fn for key, fn in simple.items() if key in c}
    return need


def url_pattern_error(pattern: object, permissions: list[str]) -> str | None:
    """Check one TV.2 glob and prove its complete host range is granted."""
    if not isinstance(pattern, str) or len(pattern) > 200:
        return "must be a string of at most 200 characters"
    if any(ch.isspace() or ord(ch) < 0x20 or ord(ch) == 0x7F for ch in pattern) or "#" in pattern:
        return "must not contain whitespace, control characters, or a fragment"
    match = URL_PATTERN.fullmatch(pattern)
    if not match:
        return "must be an http(s) URL with a canonical ASCII host and glob path/query"
    host = match.group("host")
    labels = host.split(".")
    if len(host) > 253 or not all(HOST_LABEL.fullmatch(label) for label in labels):
        return "must use canonical lowercase ASCII domain labels (IDNs use punycode)"
    port = match.group("port")
    if port is not None and not 1 <= int(port) <= 65535:
        return "port must be between 1 and 65535"

    wildcard_host = match.group("wild") is not None
    for permission in permissions:
        if not permission.startswith("network:"):
            continue
        granted_host = permission.removeprefix("network:")
        if granted_host.startswith("*."):
            grant_base = granted_host[2:]
            if host == grant_base or host.endswith("." + grant_base):
                return None
        elif not wildcard_host and host == granted_host:
            return None
    return "host is not covered by a network permission"


def validate_url_patterns(manifest: dict) -> list[str]:
    contributes = manifest.get("contributes", {})
    source = contributes.get("contentSource", {}) if isinstance(contributes, dict) else {}
    patterns = source.get("urlPatterns") if isinstance(source, dict) else None
    if patterns is None:
        return []
    if not isinstance(patterns, list):
        return ["urlPatterns must be an array"]
    if len(patterns) > 16:
        return ["urlPatterns must contain at most 16 patterns"]
    if len(set(pattern for pattern in patterns if isinstance(pattern, str))) != len(patterns):
        return ["urlPatterns must not repeat patterns"]
    permissions = manifest.get("permissions", [])
    problems = []
    for index, pattern in enumerate(patterns):
        problem = url_pattern_error(pattern, permissions)
        if problem is not None:
            problems.append(f"urlPatterns[{index}] {problem}")
    return problems


def url_pattern_matches(pattern: str, url: str) -> bool:
    """Evaluate only the documented `*` wildcard; URL fragments are ignored."""
    match = URL_PATTERN.fullmatch(pattern)
    try:
        target = urlsplit(url)
        host = target.hostname
        port = target.port
        actual_host = host.encode("idna").decode("ascii").lower() if host else ""
    except (UnicodeError, ValueError):
        return False
    if not match or target.scheme != match.group("scheme") or target.username or target.password:
        return False
    if (str(port) if port is not None else None) != match.group("port"):
        return False
    host_pattern = match.group("host")
    if match.group("wild"):
        suffix = "." + host_pattern
        if actual_host != host_pattern and not actual_host.endswith(suffix):
            return False
    elif actual_host != host_pattern:
        return False
    path_query = target.path + ("?" + target.query if target.query else "")
    return glob_star_matches(canonical_suffix(match.group("suffix") or ""), canonical_suffix(path_query))


def canonical_suffix(suffix: str) -> str:
    """Spec §3: empty path is `/`, non-ASCII is UTF-8 percent-encoded, escapes use upper-case hex.

    ASCII escapes are never decoded, so `%2F` stays distinct from `/`.
    """
    if not suffix or suffix[0] == "?":
        suffix = "/" + suffix
    out = []
    i = 0
    while i < len(suffix):
        c = suffix[i]
        if c == "%" and i + 2 < len(suffix) and all(h in "0123456789abcdefABCDEF" for h in suffix[i + 1:i + 3]):
            out.append("%" + suffix[i + 1:i + 3].upper())
            i += 3
            continue
        out.append(c if ord(c) < 0x80 else "".join(f"%{b:02X}" for b in c.encode("utf-8")))
        i += 1
    return "".join(out)


def glob_star_matches(pattern: str, value: str) -> bool:
    """Match a glob where only `*` is special and it spans `/` and query text."""
    p = v = 0
    star = retry = -1
    while v < len(value):
        if p < len(pattern) and pattern[p] == value[v]:
            p += 1
            v += 1
        elif p < len(pattern) and pattern[p] == "*":
            star = p
            p += 1
            retry = v
        elif star >= 0:
            p = star + 1
            retry += 1
            v = retry
        else:
            return False
    while p < len(pattern) and pattern[p] == "*":
        p += 1
    return p == len(pattern)


def check_example(d: Path, libraries: dict) -> None:
    where = str(d.relative_to(ROOT)).replace("\\", "/")
    m = json.loads((d / "manifest.json").read_text(encoding="utf-8"))
    for e in MANIFEST.iter_errors(m):
        fail(where, f"manifest: {e.json_path}: {e.message}")
    for problem in validate_url_patterns(m):
        fail(where, problem)
    for key in ("main", "icon", "source"):
        if key in m and not (d / m[key]).is_file():
            fail(where, f"{key} {m[key]} missing")
    for target in m.get("exports", {}).values():
        if not (d / target).is_file():
            fail(where, f"export {target} missing")
    if "source" in m:
        src = json.loads((d / m["source"]).read_text(encoding="utf-8"))
        for e in SOURCE.iter_errors(src):
            fail(where, f"source.json: {e.json_path}: {e.message}")
        host = src["baseUrl"].split("://", 1)[1].split(":")[0]
        if f"network:{host}" not in m.get("permissions", []):
            fail(where, f"source.json baseUrl needs permission network:{host}")
    if "main" in m:
        js = (d / m["main"]).read_text(encoding="utf-8")
        missing = required_exports(m) - exported_names(js)
        if missing:
            fail(where, f"{m['main']} does not export {sorted(missing)}")
        for spec in re.findall(r"""from\s+["']([^"'./][^"']*)["']""", js):
            base = spec if spec == "kmedia" else ".".join(spec.split("/")[0:1])
            if base != "kmedia" and base not in m.get("dependencies", {}):
                fail(where, f"imports {spec} but does not depend on {base}")
            if base in libraries and "/" in spec:
                sub = "./" + spec.split("/", 1)[1]
                if sub not in libraries[base].get("exports", {}):
                    fail(where, f"{base} has no export {sub}")
    entries = [s for s in m.get("contributes", {}).get("screens", []) if s.get("entry")]
    if len(entries) > 1:
        fail(where, "more than one entry screen")
    # dependencies resolve among the examples, bundled as deps/ would be
    if m.get("dependencies"):
        bundled = [
            resolve.Package.from_json({"id": lib["id"], "version": lib["version"], "deps": lib.get("dependencies", {})})
            for lib in libraries.values()
        ]
        plugin = {"id": m["id"], "version": m["version"], "kind": m["kind"], "deps": m["dependencies"]}
        got = resolve.run_vector({"plugin": plugin, "bundled": [
            {"id": b.id, "version": str(b.version), "deps": {k: v.text for k, v in b.deps.items()}} for b in bundled
        ]})
        if not got["ok"]:
            fail(where, f"dependencies do not resolve: {got}")


def manifest_verdict(m: dict) -> bool:
    """Whether the SDK accepts a manifest: schema plus the rules it cannot express."""
    return MANIFEST.is_valid(m) and not validate_url_patterns(m)


def check_shared_vectors() -> int:
    """conformance/manifest_vectors.json: the Rust tests of kmplug read the same
    file, so the CLI/app check and this one give the same verdicts (TP.17)."""
    data = json.loads((ROOT / "conformance/manifest_vectors.json").read_text(encoding="utf-8"))
    base = json.loads((ROOT / data["base"]).read_text(encoding="utf-8"))
    for v in data["manifests"]:
        m = copy.deepcopy(base)
        for k, value in v["patch"].items():
            if value is None:
                m.pop(k, None)
            else:
                m[k] = value
        if manifest_verdict(m) != v["valid"]:
            fail("manifest vectors", f"{v['name']}: expected {'valid' if v['valid'] else 'invalid'}")
    for v in data["exports"]:
        if (v["name"] in exported_names(v["js"])) != v["exports"]:
            fail("export vectors", f"{v['name']} in {v['js']!r}: expected exports={v['exports']}")
    return len(data["manifests"]) + len(data["exports"])


def check_bad_manifests(good: dict) -> None:
    cases = [
        ("library with permissions", {"kind": "library", "exports": {".": "main.js"}, "permissions": ["notify"], "contributes": None}),
        ("library without exports", {"kind": "library", "contributes": None}),
        ("unknown permission", {"permissions": ["camera"]}),
        ("wildcard network", {"permissions": ["network:*"]}),
        ("network with scheme", {"permissions": ["network:https://a.example"]}),
        ("wildcard browser", {"permissions": ["web.session:*"]}),
        ("browser with scheme", {"permissions": ["web.session:https://a.example"]}),
        ("browser user-host is not a domain", {"permissions": ["web.session:user-host"]}),
        ("bad id", {"id": "Tratu"}),
        ("bad version", {"version": "1.0"}),
        ("library-only key on extension", {"exports": {".": "main.js"}}),
        ("contribution of another kind", {"contributes": {"librarySource": {"title": "x", "capabilities": ["browse"]}}}),
        ("reserved screen id", {"contributes": {"screens": [{"id": "settings", "title": "x"}]}}),
        ("unknown field", {"permisions": []}),
        ("path escape", {"main": "../main.js"}),
        ("bad range", {"dependencies": {"k.ui": "1.x"}}),
        ("select without options", {"contributes": {"settings": {"fields": [{"key": "a", "type": "select", "title": "A"}]}}}),
    ]
    for why, patch in cases:
        bad = copy.deepcopy(good)
        for k, v in patch.items():
            if v is None:
                bad.pop(k, None)
            else:
                bad[k] = v
        if MANIFEST.is_valid(bad):
            fail("bad manifests", f"accepted: {why}")
    ok = copy.deepcopy(good)
    ok["x-notes"] = "private"
    if not MANIFEST.is_valid(ok):
        fail("bad manifests", "x- keys must be allowed")


def check_url_patterns() -> None:
    base = {
        "format": "kmplug", "apiVersion": 1, "id": "io.github.example.urlcheck",
        "name": "URL check", "version": "1.0.0", "kind": "content-source",
        "description": "URL pattern conformance.", "author": {"name": "SDK test"},
        "license": "MIT", "main": "main.js", "permissions": ["network:*.example.org"],
        "contributes": {"contentSource": {"type": "text", "title": "URL test"}},
    }
    cases = [
        ("https://*.example.org/truyen/*?q=*", "https://example.org/truyen/a/b?q=đỏ#chapter", True),
        ("https://*.example.org/truyen/*?q=*", "https://a.b.example.org/truyen/id?q=đỏ", True),
        ("https://*.example.org/truyen/*?q=*", "http://a.example.org/truyen/id?q=đỏ", False),
        ("https://*.example.org/truyen/*?q=*", "https://a.example.org/truyen/id?x=đỏ", False),
        ("https://*.example.org/truyen/*?q=*", "https://outside.test/truyen/id?q=đỏ", False),
        ("https://example.org/truyen/*", "https://example.org/truyen/id/nested", True),
    ]
    for pattern, url, expected in cases:
        if url_pattern_matches(pattern, url) != expected:
            fail("urlPatterns", f"match vector failed: {pattern} with {url}")

    good = copy.deepcopy(base)
    good["contributes"]["contentSource"]["urlPatterns"] = [cases[0][0]]
    if not MANIFEST.is_valid(good) or validate_url_patterns(good):
        fail("urlPatterns", "valid wildcard, query, and Unicode path pattern was rejected")

    bad_patterns = [
        "https://example.org/a b", "https://example.org/a#fragment",
        "https://example.org/a\t", "https://Example.org/a", "https://exämple.org/a",
        "https://a.*.example.org/a", "https://example.org:0/a", "https://example.org:65536/a",
        "ftp://example.org/a",
    ]
    for pattern in bad_patterns:
        candidate = copy.deepcopy(good)
        candidate["contributes"]["contentSource"]["urlPatterns"] = [pattern]
        if not validate_url_patterns(candidate):
            fail("urlPatterns", f"accepted invalid pattern {pattern!r}")

    for permissions, pattern in [
        (["network:example.org"], "https://*.example.org/a"),
        (["network:other.example.org"], "https://example.org/a"),
    ]:
        candidate = copy.deepcopy(good)
        candidate["permissions"] = permissions
        candidate["contributes"]["contentSource"]["urlPatterns"] = [pattern]
        if not validate_url_patterns(candidate):
            fail("urlPatterns", f"accepted host outside permissions: {pattern}")

    candidate = copy.deepcopy(good)
    candidate["contributes"]["contentSource"]["urlPatterns"] = ["https://example.org/a"] * 17
    if not validate_url_patterns(candidate):
        fail("urlPatterns", "accepted more than 16 patterns")


INDEX = validator("index.schema.json")


def check_index(path: Path, by_id: dict) -> None:
    """Repository index (spec §11): schema, newest version first, unique ids,
    entries copied right from the manifests they describe."""
    where = "examples/index"
    index = json.loads(path.read_text(encoding="utf-8"))
    for e in INDEX.iter_errors(index):
        fail(where, f"{e.json_path}: {e.message}")
    seen = set()
    for p in index.get("plugins", []):
        if p["id"] in seen:
            fail(where, f"{p['id']} listed twice")
        seen.add(p["id"])
        versions = [resolve.Version.parse(v["version"]) for v in p["versions"]]
        if versions != sorted(versions, key=lambda v: v.key(), reverse=True) or len(set(versions)) != len(versions):
            fail(where, f"{p['id']}: versions must be unique, newest first")
        m = by_id.get(p["id"])
        if not m:
            continue
        if p["kind"] != m["kind"]:
            fail(where, f"{p['id']}: kind differs from manifest")
        for v in p["versions"]:
            if v["version"] != m["version"]:
                continue
            if sorted(v["permissions"]) != sorted(m.get("permissions", [])):
                fail(where, f"{p['id']} {v['version']}: permissions differ from manifest")
            if v.get("dependencies", {}) != m.get("dependencies", {}):
                fail(where, f"{p['id']} {v['version']}: dependencies differ from manifest")
            if v["apiVersion"] != m["apiVersion"]:
                fail(where, f"{p['id']} {v['version']}: apiVersion differs from manifest")
    bad = copy.deepcopy(index)
    bad["plugins"][0]["versions"][0]["url"] = "http://insecure.example/x.kmplug"
    if INDEX.is_valid(bad):
        fail(where, "accepted a non-https download URL")
    bad = copy.deepcopy(index)
    bad["plugins"][0]["versions"][0].pop("sha256")
    if INDEX.is_valid(bad):
        fail(where, "accepted a version without sha256")


def main() -> int:
    examples = sorted(p for p in (ROOT / "examples").iterdir() if (p / "manifest.json").is_file())
    # official libraries (TP.7) and their test consumers are checked like examples
    official = sorted(p for p in (ROOT / "libraries").iterdir() if (p / "manifest.json").is_file())
    consumers = sorted(p / "test/consumer" for p in official if (p / "test/consumer/manifest.json").is_file())
    examples += official
    manifests = {p: json.loads((p / "manifest.json").read_text(encoding="utf-8")) for p in examples}
    libraries = {m["id"]: m for m in manifests.values() if m["kind"] == "library"}
    for d in examples + consumers:
        check_example(d, libraries)
    # trees the official libraries render (golden files of core/bigtext-plugin/tests/ui_library.rs)
    trees = sorted(f for p in official for f in (p / "test/trees").glob("*.json"))
    if official and not trees:
        fail("libraries", "no rendered trees: run cargo test -p bigtext-plugin --test ui_library")
    for f in trees:
        for e in UI.iter_errors(json.loads(f.read_text(encoding="utf-8"))):
            fail(str(f.relative_to(ROOT)), f"{e.json_path}: {e.message}")
    kinds = {m["kind"] for m in manifests.values()}
    if kinds != {"library-source", "content-source", "reader-extension", "library"}:
        fail("examples", f"not every kind has an example: {sorted(kinds)}")

    for f in sorted((ROOT / "conformance/ui/valid").glob("*.json")):
        for e in UI.iter_errors(json.loads(f.read_text(encoding="utf-8"))):
            fail(f.name, f"{e.json_path}: {e.message}")
    for case in json.loads((ROOT / "conformance/ui/invalid/cases.json").read_text(encoding="utf-8")):
        if UI.is_valid(case["node"]):
            fail("ui invalid", f"accepted: {case['why']}")

    check_bad_manifests(manifests[ROOT / "examples/tra-tu"])
    shared = check_shared_vectors()
    check_url_patterns()
    check_index(ROOT / "examples/index/index.json", {m["id"]: m for m in manifests.values()})

    vectors = json.loads((ROOT / "conformance/resolve_vectors.json").read_text(encoding="utf-8"))["vectors"]
    for v in vectors:
        if resolve.run_vector(v) != v["expect"]:
            fail("resolve", v["name"])

    for e in errors:
        print("FAIL", e)
    print(f"{len(examples)} examples, {len(trees)} library trees, {len(vectors)} resolve vectors, {shared} shared vectors: {'ok' if not errors else f'{len(errors)} problems'}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
