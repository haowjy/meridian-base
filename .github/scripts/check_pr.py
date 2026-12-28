#!/usr/bin/env python3
"""Check a prompt package's pull request: its description, its evidence, and leaks.

    python3 check_pr.py body.md [--title T] [--branch B] [--base origin/main] [--head HEAD]

Run it from the package's checkout before you push: these repos are public, so by the
time CI runs it, a leak is already out. Findings name the place and never print the
matched text, because CI logs are public too.
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path

SECTIONS = [
    "Changelog",
    "What changes",
    "Examples",
    "Evidence",
    "Alternatives",
    "Checks",
    "Not yet shown",
    "Issues",
    "Release order",
]

GENERATED_PATHS = ("plugin/", ".claude-plugin/", ".cursor-plugin/", "package.json")

SESSION = re.compile(r"\bc\d{2,}\b", re.I)
NO_SESSION = re.compile(r"^[-*\s]*No session:", re.I)
SOURCE = re.compile(r"https?://\S+|#\d+")
CATEGORIES = ("Added", "Changed", "Fixed", "Removed")
ENTRY = re.compile(rf"({'|'.join(CATEGORIES)}):\s+(\S.*)")
NO_ENTRY = re.compile(r"None\b\W*\w", re.I)
MAX_ENTRY = 300
NONE = re.compile(r"[-*\s]*None\b\W*\w", re.I)
EXAMPLE_PARTS = ("Before", "After", "Source")
EXAMPLE_LABEL = re.compile(rf"\b(Task|{'|'.join(EXAMPLE_PARTS)})\b[*_ ]*:", re.I)
ISSUE = re.compile(
    r"\b(?:fix(?:es|ed)?|close[sd]?|resolve[sd]?|part of):?\s+"
    r"(?:(?:[\w.-]+/[\w.-]+)?#\d+|https://github\.com/[\w.-]+/[\w.-]+/issues/\d+)",
    re.I,
)
MIN_EVIDENCE_WORDS = 6

LEAKS = [
    ("a local path", re.compile(r"(?<![\w.-])/Users/(?!me\b|you\b|name\b|user\b)\w|(?<![\w.-])/home/(?!me\b|you\b|name\b|user\b|runner\b)\w|[A-Z]:\\Users\\(?!me\b|you\b|name\b|user\b)\w")),
    ("a personal email", re.compile(r"[\w.+-]+@(?:gmail|outlook|hotmail|icloud|yahoo|proton|protonmail)\.\w+", re.I)),
    ("a key or token", re.compile(r"(?<![\w-])sk-[\w-]{20,}|\bgh[pousr]_\w{30,}|\bgithub_pat_\w{30,}|\bAKIA[0-9A-Z]{16}\b|\bxox[abp]-[\w-]{10,}|BEGIN [A-Z ]*PRIVATE KEY")),
    ("a private network address", re.compile(r"\b[\w-]+\.ts\.net\b|\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+\b")),
    ("a pasted transcript", re.compile(r"^\s*>?\s*\[\d+(?:\.\d+)?\] (?:user|assistant|injected)\b", re.M)),
    ("a link to a private repository", re.compile(r"github\.com[/:]haowjy/(?:meridian-flow|meridian-flow-docs|haowjy-docs)(?![\w-])", re.I)),
]


def git(*args: str) -> str:
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout


def sections(body: str) -> dict[str, str]:
    found: dict[str, str] = {}
    parts = re.split(r"^## +(.+?)\s*$", re.sub(r"<!--.*?-->", "", body, flags=re.S), flags=re.M)
    for name, text in zip(parts[1::2], parts[2::2]):
        found[name.lower()] = text.strip()
    return found


def check_body(body: str) -> list[str]:
    problems = []
    found = sections(body)
    for name in SECTIONS:
        if name not in ("Changelog", "Evidence") and not re.search(r"\w", found.get(name.lower(), "")):
            problems.append(f"'## {name}' is missing or empty; write 'None.' and why if it doesn't apply")
    examples, issues = found.get("examples", ""), found.get("issues", "")
    labeled = EXAMPLE_LABEL.split(examples)
    filled = {part.lower() for part, text in zip(labeled[1::2], labeled[2::2]) if re.search(r"\w", text)}
    missing = [part for part in EXAMPLE_PARTS if part.lower() not in filled]
    if examples and missing and not NONE.match(examples):
        problems.append(f"'## Examples' has no text after {', '.join(part + ':' for part in missing)}; or write 'None: <why>'")
    if issues and not ISSUE.search(issues) and not NONE.match(issues):
        problems.append("'## Issues' links none; write 'Fixes #12' or 'Part of #12', or 'None: <why>'")
    problems += changelog_entries(found.get("changelog", ""))[1]
    if not has_evidence(found.get("evidence", "")):
        problems.append(
            "'## Evidence' needs a session number and a sentence on what happened there "
            "('- c8080 turn 73: ...'), or 'No session: <why>' with a link to the source"
        )
    return problems


def has_evidence(text: str) -> bool:
    for entry in re.split(r"\n\s*(?=[-*] )|\n\s*\n", text):
        if NO_SESSION.match(entry):
            if SOURCE.search(entry):
                return True
        elif SESSION.search(entry) and len(entry.split()) >= MIN_EVIDENCE_WORDS:
            return True
    return False


def changelog_entries(text: str) -> tuple[list[tuple[str, str]], list[str]]:
    """The section's (category, text) entries and what is wrong with it. 'None: <why>' has no entries."""
    entries, problems = [], []
    lines = [" ".join(item.split()) for item in re.split(rf"^[-*] +|^(?=(?:{'|'.join(CATEGORIES)}):)", text, flags=re.M) if item.strip()]
    if not lines:
        problems.append("'## Changelog' is missing or empty; add entries, or 'None: <why>'")
    if len(lines) == 1 and NO_ENTRY.match(lines[0]):
        return [], problems
    for line in lines:
        match = ENTRY.fullmatch(line)
        if not match:
            problems.append(f"each '## Changelog' bullet starts with {', '.join(c + ':' for c in CATEGORIES)} or is the only one and says 'None: <why>'")
            break
        if len(match[2]) > MAX_ENTRY:
            problems.append(f"a '## Changelog' entry is {len(match[2])} characters; keep it to {MAX_ENTRY} and put the rest under What changes")
        entries.append((match[1], match[2]))
    return entries, problems


def unreleased(changelog: str) -> str | None:
    match = re.search(r"^## \[Unreleased\][ \t]*$(.*?)(?=^## |\Z)", changelog, re.M | re.S | re.I)
    return match[1].strip() if match else None


def check_files(files: list[str], base: str, head: str) -> list[str]:
    problems = []
    if any(f.startswith(GENERATED_PATHS) for f in files):
        problems.append("the diff holds built plugin files; the release rebuilds them, so restore them from the base")
    if "CHANGELOG.md" in files:
        fork = git("merge-base", base, head).strip()
        if unreleased(git("show", f"{head}:CHANGELOG.md")) != unreleased(git("show", f"{fork}:CHANGELOG.md")):
            problems.append("[Unreleased] in CHANGELOG.md changed; put the entry in '## Changelog' here, and the release compiles it")
    return problems


def check_leaks(sources: list[tuple[str, str]]) -> list[str]:
    return [f"{where} holds {what}" for where, text in sources for what, pattern in LEAKS if pattern.search(text)]


def added_lines(base: str, head: str) -> list[tuple[str, str]]:
    sources, path, line, in_hunk = [], "", 0, False
    for raw in git("diff", "--unified=0", "--no-color", "--no-ext-diff", f"{base}...{head}").splitlines():
        if raw.startswith("diff --git "):
            in_hunk = False
        elif raw.startswith("+++ ") and not in_hunk:  # in a hunk, an added line that starts "++ "
            path = raw[6:]
        elif raw.startswith("@@"):
            in_hunk = True
            line = int(re.search(r"\+(\d+)", raw).group(1))
        elif raw.startswith("+"):
            sources.append((f"{path}:{line}", raw[1:]))
            line += 1
    return sources


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("body", type=Path)
    parser.add_argument("--title", default="")
    parser.add_argument("--branch", default="")
    parser.add_argument("--base", default="origin/main")
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--advisory", action="store_true", help="only leaks fail (drafts, outside contributors)")
    args = parser.parse_args()

    body = args.body.read_text(encoding="utf-8")
    files = git("diff", "--name-only", f"{args.base}...{args.head}").splitlines()
    commits = git("log", "--format=%h%x00%B%x01", f"{args.base}..{args.head}").split("\x01")
    messages = [c.strip().split("\0", 1) for c in commits if c.strip()]
    # A co-author trailer carries the address its author publishes under.
    trailers = re.compile(r"^(?:Co-authored-by|Signed-off-by):.*$", re.I | re.M)

    problems = check_body(body) + check_files(files, args.base, args.head)
    leaks = check_leaks(
        [("the title", args.title), ("the branch name", args.branch), ("the description", body)]
        + [(f"commit {sha}'s message", trailers.sub("", text)) for sha, text in messages]
        + added_lines(args.base, args.head)
    )

    for problem in problems:
        print(f"::{'warning' if args.advisory else 'error'}::{problem}")
    for leak in leaks:
        print(f"::error::{leak}")
    if not problems and not leaks:
        print("The pull request is complete and no leak was found.")
    return 1 if leaks or (problems and not args.advisory) else 0


if __name__ == "__main__":
    sys.exit(main())
