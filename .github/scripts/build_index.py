"""Build the official catalogue with the pinned CLI and verify its signing key."""

import argparse
import base64
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

ROOT = Path(__file__).resolve().parents[2]
REPO_FINGERPRINT = "7d18370ac13dfd36"
CLI_SHA256 = "b453480c77b9e0d3652f32b28cbc0292a8975978ae3a16e7abd15b04a52e3a14"


def checked_index(raw, envelope):
    if len(raw) > 5 * 1024 * 1024 or len(envelope) > 8192:
        raise RuntimeError("Index or signature is too large.")
    signature = json.loads(envelope)
    if signature.get("algorithm") != "ed25519":
        raise RuntimeError("The repository signature must use Ed25519.")
    public = base64.b64decode(signature["publicKey"], validate=True)
    value = base64.b64decode(signature["signature"], validate=True)
    if len(public) != 32 or len(value) != 64:
        raise RuntimeError("Invalid repository signature lengths.")
    if hashlib.sha256(public).hexdigest()[:16] != REPO_FINGERPRINT:
        raise RuntimeError("Repository signing key differs from the key pinned by KMedia.")
    try:
        Ed25519PublicKey.from_public_bytes(public).verify(value, raw)
    except InvalidSignature:
        raise RuntimeError("Index bytes do not match their signature.") from None
    index = json.loads(raw)
    if index.get("format") != "kmplug-index" or index.get("version") != 1:
        raise RuntimeError("Invalid repository index format.")
    if not isinstance(index.get("plugins"), list):
        raise RuntimeError("Index plugins must be an array.")
    return index


def baseline(root, ref):
    if ref:
        if not re.fullmatch(r"[0-9a-fA-F]{40}|[0-9a-fA-F]{64}", ref):
            raise RuntimeError("The baseline reference must be a full commit SHA.")
        contents = []
        for name in ("index.json", "index.json.sig"):
            result = subprocess.run(
                ["git", "-C", str(root), "show", f"{ref}:{name}"],
                capture_output=True, check=False, timeout=30,
            )
            if result.returncode:
                raise RuntimeError(f"Cannot read trusted baseline {name} from Git.")
            contents.append(result.stdout)
        raw, envelope = contents
    else:
        raw = (root / "index.json").read_bytes()
        envelope = (root / "index.json.sig").read_bytes()
    checked_index(raw, envelope)
    return raw


def signing_key(value):
    try:
        secret = base64.b64decode(value.strip(), validate=True)
        if len(secret) != 32:
            raise ValueError
        key = Ed25519PrivateKey.from_private_bytes(secret)
    except (ValueError, TypeError):
        raise RuntimeError("KMPLUG_REPO_KEY must contain the existing base64 32-byte repository key.") from None
    public = key.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)
    if hashlib.sha256(public).hexdigest()[:16] != REPO_FINGERPRINT:
        raise RuntimeError("Refusing to sign with a different repository key.")
    return value.strip()


@contextmanager
def key_file(args):
    if not args.sign:
        yield None
        return
    if args.key_file:
        path = args.key_file.resolve()
        signing_key(path.read_bytes())
        yield path
        return
    value = signing_key(os.environ.get("KMPLUG_REPO_KEY", "").encode("ascii"))
    # Only a secret-bearing main job uses this private, temporary directory.
    with tempfile.TemporaryDirectory(prefix="kmplug-sign-") as directory:
        path = Path(directory) / "repo.key"
        path.write_bytes(value)
        path.chmod(0o600)
        try:
            yield path
        finally:
            path.unlink(missing_ok=True)


def build(args):
    root = args.repo.resolve()
    if args.sign and os.environ.get("GITHUB_ACTIONS") == "true":
        if os.environ.get("GITHUB_EVENT_NAME") not in ("push", "workflow_dispatch"):
            raise RuntimeError("Signing is only allowed after a trusted push or manual dispatch.")
        if os.environ.get("GITHUB_REF") != "refs/heads/main":
            raise RuntimeError("Signing is only allowed on main.")
    cli = root / "tools/kmplug/kmplug.exe"
    if hashlib.sha256(cli.read_bytes()).hexdigest() != CLI_SHA256:
        raise RuntimeError("Bundled kmplug hash does not match the reviewed version.")
    if not (root / "repo.json").is_file() or not (root / "plugins").is_dir():
        raise RuntimeError("Expected repo.json and a plugins directory at the repository root.")
    previous = baseline(root, args.baseline_ref)
    descriptors = {}
    for path in sorted((root / "plugins").glob("*.json")):
        descriptor = json.loads(path.read_text(encoding="utf-8-sig"))
        if descriptor.get("id") != path.stem:
            raise RuntimeError(f"Descriptor id differs from its filename: {path.name}")
        descriptors[path.stem] = descriptor

    site = root / "site"
    if site.is_symlink():
        raise RuntimeError("Refusing a symlink as the site directory.")
    site.mkdir(exist_ok=True)
    unexpected = {path.name for path in site.iterdir()} - {"index.json", "index.json.sig", ".nojekyll"}
    if unexpected:
        raise RuntimeError("The site directory contains unexpected files; it will not be uploaded.")
    command = [str(cli), "index", str(root), "--official"]
    if args.local_packages:
        command.extend(["--local", str(args.local_packages.resolve())])
    # Never pass the signing secret to the CLI through its environment.
    child_env = {name: value for name, value in os.environ.items() if name != "KMPLUG_REPO_KEY"}
    with key_file(args) as key:
        (site / "index.json").write_bytes(previous)
        (site / "index.json.sig").unlink(missing_ok=True)
        if key:
            command.extend(["--key", str(key)])
        result = subprocess.run(
            command, cwd=root, env=child_env, capture_output=True, text=True,
            encoding="utf-8", errors="replace", timeout=900, check=False,
        )
        if result.returncode:
            raise RuntimeError("kmplug index failed:\n" + result.stdout + result.stderr)

    raw = (site / "index.json").read_bytes()
    index = json.loads(raw)
    plugins = index.get("plugins", [])
    if not isinstance(plugins, list) or len(plugins) != len(descriptors):
        raise RuntimeError("Generated plugin count differs from the descriptor count.")
    if {plugin["id"] for plugin in plugins} != set(descriptors):
        raise RuntimeError("Generated plugin ids differ from the descriptor ids.")
    if any(plugin.get("kind") == "content-source" for plugin in plugins):
        raise RuntimeError("Content sources are not accepted by the official repository.")
    if args.sign:
        envelope = (site / "index.json.sig").read_bytes()
        checked_index(raw, envelope)
        # The workflow commits this exact pair together, then deploys the same bytes.
        (root / "index.json").write_bytes(raw)
        (root / "index.json.sig").write_bytes(envelope)
        checked_index((root / "index.json").read_bytes(), (root / "index.json.sig").read_bytes())
        (site / ".nojekyll").write_bytes(b"")
    print(f"{'Signed and verified' if args.sign else 'Checked'} {len(plugins)} plugin(s).")
    print(f"Repository key: {REPO_FINGERPRINT}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=ROOT)
    parser.add_argument("--baseline-ref", help="Trusted base commit SHA for pull request checks.")
    parser.add_argument("--sign", action="store_true", help="Sign and promote the verified pair to the repository root.")
    parser.add_argument("--key-file", type=Path, help="Existing local key; CI uses KMPLUG_REPO_KEY instead.")
    parser.add_argument("--local-packages", type=Path, help="Use already-verified local packages for an offline check.")
    args = parser.parse_args()
    if args.key_file and not args.sign:
        parser.error("--key-file requires --sign")
    build(args)


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, OSError, ValueError, KeyError, subprocess.TimeoutExpired) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
