"""Compute the benchmark source revision and emit the benchmark.json entry.

Mirrors the publisher's `sourceFiles()` contract: walk the submission tree,
skip forbidden paths and the capture files, hash each file, then hash the
sorted [path, sha256] list.

Usage: python scripts/benchmark_entry.py [--dir build/submission]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

FORBIDDEN = re.compile(
    r"^(?:node_modules|\.git|\.benchmark|\.openai|\.vercel|\.next|\.cache|coverage|\.codex|\.gemini|"
    r"\.claude|\.agents|\.npmrc|\.netrc|\.pypirc|\.yarnrc(?:\.yml)?|\.env(?:\..*)?|"
    r"id_(?:rsa|ed25519)(?:\.pub)?|.*\.(?:jsonl|ndjson|log|pem|key|pfx|p12)|"
    r".*(?:transcript|credentials|private[-_]?key|service[-_]?account|session[-_]?export|tool[-_]?output|rollout).*\.(?:json|txt|yaml|yml|md))$",
    re.IGNORECASE,
)
CAPTURES = {"screenshots/hero.webp", "screenshots/mobile.webp"}


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def source_files(root: Path) -> list[tuple[str, bytes]]:
    output = []
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(root).as_posix()
        if rel in CAPTURES:
            continue
        if any(FORBIDDEN.match(part) for part in rel.split("/")):
            continue
        output.append((rel, path.read_bytes()))
    return output


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dir", default="build/submission")
    parser.add_argument("--model", default="DeepSeek V4.1 Flash 1214 (Max)")
    parser.add_argument("--model-key", default="deepseek-v4-1-flash-1214-max")
    parser.add_argument("--effort", default="max")
    parser.add_argument("--path", default="rolex submariner/deepseek v4.1 flash 1214 max")
    args = parser.parse_args()

    root = Path(args.dir).resolve()
    files = source_files(root)
    revision = sha256(json.dumps([[rel, sha256(data)] for rel, data in files]).encode())
    entry = {
        "path": args.path,
        "key": "rolex-submariner",
        "modelKey": args.model_key,
        "provider": "manual",
        "configuredModel": args.model,
        "effort": args.effort,
        "screenshot": args.path + "/screenshots/hero.webp",
        "sourceRevision": revision,
        "evidence": {
            "hero": {
                "path": args.path + "/screenshots/hero.webp",
                "revision": revision,
                "width": 1440,
                "height": 900,
                "preserved": False,
            }
        },
    }
    print(json.dumps({"files": len(files), "revision": revision, "entry": entry}, indent=2))


if __name__ == "__main__":
    main()
