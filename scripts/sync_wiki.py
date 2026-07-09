#!/usr/bin/env python3
"""Sync docs/wiki markdown files to the GitHub wiki repository."""

from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
WIKI_SOURCE = ROOT / "docs" / "wiki"


def run(args: list[str], cwd: Path, *, check: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(args, cwd=cwd, text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=check)


def repo_slug() -> str:
    env_repo = os.environ.get("GITHUB_REPOSITORY")
    if env_repo:
        return env_repo

    remote = run(["git", "remote", "get-url", "origin"], ROOT).stdout.strip()
    if remote.endswith(".git"):
        remote = remote[:-4]
    if remote.startswith("git@github.com:"):
        return remote.removeprefix("git@github.com:")
    if remote.startswith("https://github.com/"):
        return remote.removeprefix("https://github.com/")
    raise SystemExit(f"Cannot infer GitHub repository from origin: {remote}")


def remote_url(slug: str) -> str:
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if token:
        return f"https://x-access-token:{token}@github.com/{slug}.wiki.git"
    return f"https://github.com/{slug}.wiki.git"


def redact(text: str) -> str:
    return re.sub(r"x-access-token:[^@]+@", "x-access-token:[REDACTED]@", text)


def copy_wiki_files(target: Path) -> None:
    for child in target.iterdir():
        if child.name == ".git":
            continue
        if child.is_dir():
            shutil.rmtree(child)
        else:
            child.unlink()

    for source in WIKI_SOURCE.rglob("*"):
        if source.is_dir():
            continue
        relative = source.relative_to(WIKI_SOURCE)
        destination = target / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, destination)


def ensure_git_identity(repo: Path) -> None:
    run(["git", "config", "user.name", "elcathon-wiki-sync"], repo)
    run(["git", "config", "user.email", "actions@users.noreply.github.com"], repo)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--message", default="docs: sync wiki")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    if not WIKI_SOURCE.exists():
        raise SystemExit(f"Missing wiki source directory: {WIKI_SOURCE}")

    slug = repo_slug()
    url = remote_url(slug)

    with tempfile.TemporaryDirectory(prefix="elcathon-wiki-") as temp:
        wiki = Path(temp) / "wiki"
        clone = run(["git", "clone", url, str(wiki)], ROOT, check=False)
        if clone.returncode != 0:
            wiki.mkdir(parents=True, exist_ok=True)
            run(["git", "init", "-b", "master"], wiki)
            run(["git", "remote", "add", "origin", url], wiki)

        ensure_git_identity(wiki)
        copy_wiki_files(wiki)

        status = run(["git", "status", "--short"], wiki).stdout.strip()
        if not status:
            print("Wiki already up to date.")
            return 0

        print(status)
        if args.dry_run:
            print("Dry run: wiki not committed or pushed.")
            return 0

        run(["git", "add", "."], wiki)
        run(["git", "commit", "-m", args.message], wiki)
        push = run(["git", "push", "origin", "HEAD:master"], wiki, check=False)
        if push.returncode != 0:
            sys.stderr.write(redact(push.stderr))
            if "Repository not found" in push.stderr:
                sys.stderr.write(
                    "\nGitHub Wiki repository not initialized.\n"
                    "Visit https://github.com/uwais-ix/elcathon/wiki and create the first page\n"
                    "to initialize the wiki, then re-run this script.\n"
                )
            return push.returncode

    print(f"Synced docs/wiki to {slug}.wiki")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
