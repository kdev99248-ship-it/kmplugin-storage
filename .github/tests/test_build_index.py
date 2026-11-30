"""Security checks use fresh synthetic keys, never the repository's private key."""

import argparse
import base64
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import types
import unittest
from unittest.mock import patch
import uuid

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PrivateFormat, NoEncryption, PublicFormat

spec = importlib.util.spec_from_file_location("index_builder", Path(__file__).resolve().parents[1] / "scripts/build_index.py")
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class SigningGuards(unittest.TestCase):
    def setUp(self):
        self.key = Ed25519PrivateKey.generate()
        self.public = self.key.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)
        self.raw = json.dumps({
            "format": "kmplug-index", "version": 1, "name": "Test repository",
            "updated": "2026-11-30T00:00:00Z", "plugins": [],
        }).encode()
        self.envelope = json.dumps({
            "algorithm": "ed25519",
            "publicKey": base64.b64encode(self.public).decode(),
            "signature": base64.b64encode(self.key.sign(self.raw)).decode(),
        }).encode()
        self.fingerprint = hashlib.sha256(self.public).hexdigest()[:16]
        self.pin = patch.object(builder, "REPO_FINGERPRINT", self.fingerprint)
        self.pin.start()
        self.addCleanup(self.pin.stop)

    def test_valid_signature(self):
        self.assertEqual(builder.checked_index(self.raw, self.envelope)["plugins"], [])

    def test_changed_bytes_are_rejected(self):
        with self.assertRaisesRegex(RuntimeError, "do not match"):
            builder.checked_index(self.raw + b"\n", self.envelope)

    def test_other_repository_key_is_rejected(self):
        with patch.object(builder, "REPO_FINGERPRINT", "0" * 16):
            with self.assertRaisesRegex(RuntimeError, "pinned"):
                builder.checked_index(self.raw, self.envelope)

    def test_wrong_algorithm_is_rejected(self):
        envelope = json.loads(self.envelope)
        envelope["algorithm"] = "rsa"
        with self.assertRaisesRegex(RuntimeError, "Ed25519"):
            builder.checked_index(self.raw, json.dumps(envelope).encode())

    def test_wrong_signature_length_is_rejected(self):
        envelope = json.loads(self.envelope)
        envelope["signature"] = base64.b64encode(b"short").decode()
        with self.assertRaisesRegex(RuntimeError, "lengths"):
            builder.checked_index(self.raw, json.dumps(envelope).encode())

    def test_signing_key_must_match_the_pin(self):
        secret = self.key.private_bytes(Encoding.Raw, PrivateFormat.Raw, NoEncryption())
        self.assertEqual(builder.signing_key(base64.b64encode(secret)), base64.b64encode(secret))
        with patch.object(builder, "REPO_FINGERPRINT", "0" * 16):
            with self.assertRaisesRegex(RuntimeError, "different repository key"):
                builder.signing_key(base64.b64encode(secret))

    def test_invalid_secret_is_rejected(self):
        with self.assertRaisesRegex(RuntimeError, "base64"):
            builder.signing_key(b"not a valid private key")

    def test_check_mode_does_not_read_a_secret(self):
        with patch.object(builder, "signing_key", side_effect=AssertionError("Secret access")):
            with builder.key_file(argparse.Namespace(sign=False, key_file=None)) as path:
                self.assertIsNone(path)

    def test_temporary_secret_is_deleted_on_failure(self):
        secret = self.key.private_bytes(Encoding.Raw, PrivateFormat.Raw, NoEncryption())
        directory = Path(tempfile.gettempdir()) / ("kmplug-unit-" + uuid.uuid4().hex)
        directory.mkdir()
        try:
            with patch.dict(os.environ, {"KMPLUG_REPO_KEY": base64.b64encode(secret).decode()}):
                with patch.object(builder.tempfile, "TemporaryDirectory") as factory:
                    factory.return_value.__enter__.return_value = str(directory)
                    factory.return_value.__exit__.return_value = False
                    with self.assertRaisesRegex(RuntimeError, "simulated"):
                        with builder.key_file(argparse.Namespace(sign=True, key_file=None)) as path:
                            self.assertTrue(path.is_file())
                            self.assertEqual(path.read_bytes(), base64.b64encode(secret))
                            raise RuntimeError("simulated")
            self.assertFalse((directory / "repo.key").exists())
        finally:
            (directory / "repo.key").unlink(missing_ok=True)
            directory.rmdir()

    def test_pr_and_non_main_cannot_sign(self):
        args = argparse.Namespace(repo=builder.ROOT, sign=True)
        for event, ref in [
            ("pull_request", "refs/heads/main"),
            ("pull_request_target", "refs/heads/main"),
            ("push", "refs/heads/feature"),
        ]:
            with self.subTest(event=event, ref=ref):
                with patch.dict(os.environ, {"GITHUB_ACTIONS": "true", "GITHUB_EVENT_NAME": event, "GITHUB_REF": ref}):
                    with self.assertRaisesRegex(RuntimeError, "Signing is only allowed"):
                        builder.build(args)

    def test_baseline_ref_requires_full_commit_sha(self):
        with patch.object(builder.subprocess, "run", side_effect=AssertionError("Git was called")):
            with self.assertRaisesRegex(RuntimeError, "full commit SHA"):
                builder.baseline(builder.ROOT, "main:index.json")

    def test_pr_baseline_comes_from_git_blobs(self):
        sha = "a" * 40
        def git_result(command, **kwargs):
            self.assertEqual(command[:4], ["git", "-C", str(builder.ROOT), "show"])
            self.assertTrue(command[-1].startswith(sha + ":"))
            raw = self.raw if command[-1].endswith(":index.json") else self.envelope
            return types.SimpleNamespace(returncode=0, stdout=raw)
        with patch.object(builder.subprocess, "run", side_effect=git_result) as run:
            self.assertEqual(builder.baseline(builder.ROOT, sha), self.raw)
            self.assertEqual(run.call_count, 2)


if __name__ == "__main__":
    unittest.main()
