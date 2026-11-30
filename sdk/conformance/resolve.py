"""Reference implementation of plugin dependency resolution (spec.md §7).

The app (TP.3) and `kmplug check` must give the same answers on
resolve_vectors.json. Run `python resolve.py` to check the vectors.

Input of resolve(): the plugin to install, the plugins already installed
(with their dependencies) and the packages bundled in its deps/. Output: a
plan (install / update / keep per library slot) or an error.
"""
from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

MAX_DEPTH = 8
MAX_PACKAGES = 32

SEMVER = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$")
COMPARATOR = re.compile(r"^(>=|<=|>|<|=)?(.+)$")


class ResolveError(Exception):
    def __init__(self, code: str, id: str, detail: str = ""):
        super().__init__(f"{code}: {id} {detail}".strip())
        self.code = code
        self.id = id


# ---------- versions ----------

@dataclass(frozen=True)
class Version:
    major: int
    minor: int
    patch: int
    pre: tuple = ()

    @staticmethod
    def parse(text: str) -> "Version":
        m = SEMVER.match(text)
        if not m:
            raise ValueError(f"bad version {text!r}")
        pre = tuple(int(p) if p.isdigit() else p for p in m.group(4).split(".")) if m.group(4) else ()
        return Version(int(m.group(1)), int(m.group(2)), int(m.group(3)), pre)

    @property
    def core(self) -> tuple:
        return (self.major, self.minor, self.patch)

    def key(self) -> tuple:
        # a release sorts after its pre-releases; numeric identifiers before alphanumeric ones
        pre = tuple((0, p, "") if isinstance(p, int) else (1, 0, p) for p in self.pre)
        return (self.core, 1 if not self.pre else 0, pre)

    def __lt__(self, other: "Version") -> bool:
        return self.key() < other.key()

    def __le__(self, other: "Version") -> bool:
        return self.key() <= other.key()

    def __str__(self) -> str:
        return ".".join(map(str, self.core)) + ("-" + ".".join(map(str, self.pre)) if self.pre else "")


def slot_of(v: Version) -> str:
    """Slot key (spec §7.2): MAJOR, or 0.MINOR when MAJOR is 0."""
    return str(v.major) if v.major > 0 else f"0.{v.minor}"


def next_slot_start(v: Version) -> Version:
    return Version(v.major + 1, 0, 0) if v.major > 0 else Version(0, v.minor + 1, 0)


# ---------- ranges ----------

@dataclass(frozen=True)
class Range:
    text: str
    comparators: tuple  # of (op, Version)
    slot: str

    @staticmethod
    def parse(text: str) -> "Range":
        text = text.strip()
        if text.startswith("^") or text.startswith("~"):
            base = Version.parse(text[1:])
            if text[0] == "^":
                if base.major > 0:
                    upper = Version(base.major + 1, 0, 0)
                elif base.minor > 0:
                    upper = Version(0, base.minor + 1, 0)
                else:
                    return Range(text, (("=", base),), slot_of(base))
            else:
                upper = Version(base.major, base.minor + 1, 0)
            return Range(text, ((">=", base), ("<", upper)), slot_of(base))
        parts = text.split(" ")
        if len(parts) == 1 and SEMVER.match(parts[0]):
            v = Version.parse(parts[0])
            return Range(text, (("=", v),), slot_of(v))
        comps = []
        for part in parts:
            m = COMPARATOR.match(part)
            if not m or not m.group(1):
                raise ResolveError("invalid_range", text)
            comps.append((m.group(1), Version.parse(m.group(2))))
        lowers = [v for op, v in comps if op in (">=", ">", "=")]
        uppers = [(op, v) for op, v in comps if op in ("<", "<=", "=")]
        if not lowers or not uppers:
            raise ResolveError("invalid_range", text)
        low = max(lowers)
        slot = slot_of(low)
        for op, v in uppers:
            inside = v <= next_slot_start(low) if op == "<" else slot_of(v) == slot
            if not inside:
                raise ResolveError("invalid_range", text)
        return Range(text, tuple(comps), slot)

    def satisfied_by(self, v: Version) -> bool:
        for op, c in self.comparators:
            ok = {
                "=": v.key() == c.key(),
                ">=": c <= v,
                ">": c < v,
                "<=": v <= c,
                "<": v < c,
            }[op]
            if not ok:
                return False
        if v.pre:
            # a pre-release only matches a range that names a pre-release of the same version
            return any(c.pre and c.core == v.core for _, c in self.comparators)
        return True


# ---------- packages ----------

@dataclass
class Package:
    id: str
    version: Version
    kind: str = "library"
    deps: dict = field(default_factory=dict)  # id -> Range
    manual: bool = False

    @staticmethod
    def from_json(o: dict) -> "Package":
        return Package(
            id=o["id"],
            version=Version.parse(o["version"]),
            kind=o.get("kind", "library"),
            deps={k: Range.parse(v) for k, v in o.get("deps", {}).items()},
            manual=o.get("manual", False),
        )

    @property
    def slot(self) -> tuple:
        return (self.id, slot_of(self.version))


def resolve(plugin: Package, installed: list[Package], bundled: list[Package]) -> list[dict]:
    """Returns the plan: [{id, version, action}] with action install / update / keep, sorted by id."""
    others = [p for p in installed if p.id != plugin.id]
    libraries = {p.slot: p for p in others if p.kind == "library"}
    # slot -> list of (range, requester)
    constraints: dict[tuple, list] = {}
    for p in others:
        for dep_id, r in p.deps.items():
            constraints.setdefault((dep_id, r.slot), []).append((r, p.id))

    plan: dict[tuple, tuple] = {}  # slot -> (Package, action)
    queue = [(dep_id, r, (plugin.id,)) for dep_id, r in plugin.deps.items()]
    while queue:
        dep_id, r, path = queue.pop(0)
        if dep_id in path:
            raise ResolveError("cycle", dep_id, " -> ".join(path + (dep_id,)))
        if len(path) > MAX_DEPTH:
            raise ResolveError("too_many", dep_id, "too deep")
        slot = (dep_id, r.slot)
        constraints.setdefault(slot, []).append((r, path[-1]))
        if slot in plan:
            chosen = plan[slot][0]
            if not r.satisfied_by(chosen.version):
                raise ResolveError("conflict", dep_id, f"{path[-1]} needs {r.text}, plan has {chosen.version}")
            continue
        current = libraries.get(slot)
        needs = constraints[slot]
        if current and all(rr.satisfied_by(current.version) for rr, _ in needs):
            plan[slot] = (current, "keep")
            continue
        candidates = [
            b for b in bundled
            if b.slot == slot
            and all(rr.satisfied_by(b.version) for rr, _ in needs)
            and (current is None or current.version <= b.version)
        ]
        if not candidates:
            exists = current is not None or any(b.slot == slot for b in bundled)
            who = ", ".join(f"{w} needs {rr.text}" for rr, w in needs)
            raise ResolveError("conflict" if exists else "missing", dep_id, who)
        best = max(candidates, key=lambda b: b.version.key())
        if best.kind != "library":
            raise ResolveError("invalid", dep_id, "dependency is not a library")
        plan[slot] = (best, "update" if current else "install")
        if current:
            # the old version's own needs no longer apply
            for key in constraints:
                constraints[key] = [(rr, w) for rr, w in constraints[key] if w != current.id]
        if sum(1 for _, a in plan.values() if a != "keep") > MAX_PACKAGES:
            raise ResolveError("too_many", dep_id, "too many packages")
        for sub_id, sub_r in best.deps.items():
            queue.append((sub_id, sub_r, path + (dep_id,)))

    return sorted(
        ({"id": p.id, "version": str(p.version), "action": a} for p, a in plan.values()),
        key=lambda e: (e["id"], e["version"]),
    )


def run_vector(v: dict) -> dict:
    try:
        plugin = Package.from_json(v["plugin"])
        installed = [Package.from_json(p) for p in v.get("installed", [])]
        # what can be fetched: the plugin's deps/ plus libraries listed in enabled repositories (spec §11)
        bundled = [Package.from_json(p) for p in v.get("bundled", []) + v.get("repo", [])]
        return {"ok": True, "plan": resolve(plugin, installed, bundled)}
    except ResolveError as e:
        return {"ok": False, "error": e.code, "id": e.id}


def main() -> int:
    vectors = json.loads((Path(__file__).parent / "resolve_vectors.json").read_text(encoding="utf-8"))
    failed = 0
    for v in vectors["vectors"]:
        got = run_vector(v)
        if got != v["expect"]:
            failed += 1
            print(f"FAIL {v['name']}\n  expected {v['expect']}\n  got      {got}")
    print(f"{len(vectors['vectors']) - failed}/{len(vectors['vectors'])} resolve vectors pass")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
