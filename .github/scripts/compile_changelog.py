#!/usr/bin/env python3
"""Write CHANGELOG.md's [Unreleased] section from the PRs merged since the last release.

    python3 compile_changelog.py [--dry-run]

Run it from a package's checkout, on an up-to-date main, right before `mars version`,
which refuses uncommitted changes; so this commits the result. It fails when there is
nothing to report, so no release goes out empty. Each entry comes from the '## Changelog'
section of its PR's description. Read them with --dry-run first, and fix one by editing
its PR's description.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tomllib
from pathlib import Path

from check_pr import CATEGORIES, changelog_entries, check_leaks, git, sections, unreleased

CHANGELOG = Path("CHANGELOG.md")
MANIFEST = Path("plugin/.mars-plugin.json")
RELEASE_SUBJECT = re.compile(r"^v\d+\.\d+\.\d+$")
PR_LIMIT = 500


def fail(message: str) -> None:
    sys.exit(f"compile_changelog: {message}")


def merged_prs(commits: set[str]) -> list[dict]:
    if not commits:
        return []
    out = subprocess.run(
        ["gh", "pr", "list", "--state", "merged", "--base", "main", "--limit", str(PR_LIMIT),
         "--json", "number,url,body,mergeCommit"],
        check=True, capture_output=True, text=True,
    ).stdout
    prs = [pr for pr in json.loads(out) if (pr["mergeCommit"] or {}).get("oid") in commits]
    return sorted(prs, key=lambda pr: pr["number"])


def version(text: str) -> tuple[int, ...]:
    return tuple(int(n) for n in text.strip().lstrip("v").split("."))


def allowed(candidate: tuple[int, ...], constraint: str) -> bool:
    for part in filter(None, (p.strip() for p in constraint.split(","))):
        match = re.fullmatch(r"(>=|<)\s*([\d.]+)", part)
        if not match:
            fail(f"mars.toml has the version constraint '{part}'; this script reads only >= and <")
        if (candidate >= version(match[2])) != (match[1] == ">="):
            return False
    return True


def bundled_updates(resolved_manifest: Path | None = None) -> list[str]:
    """The dependencies whose newer release the plugin rebuild in `mars version` will pick up."""
    if not MANIFEST.exists():
        return []
    bundled = json.loads(MANIFEST.read_text()).get("dependencies", {})
    direct = tomllib.loads(Path("mars.toml").read_text()).get("dependencies", {})
    lines = []
    if resolved_manifest is not None:
        resolved = json.loads(resolved_manifest.read_text()).get("dependencies", {})
        for name, new_info in sorted(resolved.items()):
            old_info = bundled.get(name)
            new_ver = new_info.get("version")
            old_ver = old_info.get("version") if old_info else None
            new_commit = new_info.get("commit")
            old_commit = old_info.get("commit") if old_info else None
            if old_info is None:
                if name in direct and new_ver:
                    lines.append(f"- The plugin bundles [{name} {new_ver}]({direct[name]['url']}/blob/v{new_ver}/CHANGELOG.md).")
                elif new_ver:
                    lines.append(f"- The plugin bundles {name} {new_ver}.")
                elif new_commit:
                    lines.append(f"- The plugin bundles {name} ({new_commit[:8]}).")
            elif new_ver and old_ver and new_ver != old_ver:
                try:
                    verb = "up from" if version(new_ver) > version(old_ver) else "changed from"
                except ValueError:
                    verb = "changed from"
                if name in direct:
                    lines.append(
                        f"- The plugin bundles [{name} {new_ver}]({direct[name]['url']}/blob/v{new_ver}/CHANGELOG.md), "
                        f"{verb} {old_ver}."
                    )
                else:
                    lines.append(f"- The plugin bundles {name} {new_ver}, {verb} {old_ver}.")
            elif new_commit and old_commit and new_commit != old_commit:
                lines.append(f"- The plugin bundles {name} ({new_commit[:8]}), up from {old_commit[:8]}.")
        return lines

    for name, dep in direct.items():
        if name not in bundled:
            continue
        refs = git("ls-remote", "--tags", "--refs", dep["url"], "v*")
        tags = [version(t) for t in re.findall(r"refs/tags/(v\d+\.\d+\.\d+)$", refs, re.M)]
        newest = max((t for t in tags if allowed(t, dep.get("version", ""))), default=None)
        if newest and newest > version(bundled[name]["version"]):
            new = ".".join(map(str, newest))
            lines.append(
                f"- The plugin bundles [{name} {new}]({dep['url']}/blob/v{new}/CHANGELOG.md), "
                f"up from {bundled[name]['version']}."
            )
    return lines


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--dry-run", action="store_true", help="print the section; change nothing")
    parser.add_argument("--skip-empty", action="store_true", help="exit 0 with no output when nothing changed since the last tag")
    parser.add_argument("--resolved-manifest", type=Path, help="path to a freshly built .mars-plugin.json to diff direct and transitive bundled dependencies")
    args = parser.parse_args()

    git("fetch", "--quiet", "--tags", "origin", "main")
    if not args.dry_run:
        if git("status", "--porcelain"):
            fail("commit or discard your changes first")
        if git("branch", "--show-current").strip() != "main" or git("rev-parse", "HEAD") != git("rev-parse", "origin/main"):
            fail("run this on main, level with origin/main")

    tag = git("describe", "--tags", "--abbrev=0", "--match", "v*", "origin/main").strip()
    current = tomllib.loads(git("show", "origin/main:mars.toml"))["package"]["version"]
    if tag != f"v{current}":
        fail(f"mars.toml says {current} but the last tag is {tag}; finish that release first, or its entries repeat")
    commits = set(git("rev-list", f"{tag}..origin/main").split())
    content = git("show", "origin/main:CHANGELOG.md")
    old = unreleased(content)
    if old is None:
        fail("CHANGELOG.md has no '## [Unreleased]' heading")
    if old:
        fail("[Unreleased] already has entries. If this put them there, go on to `mars version`; if not, move each into its PR's description and empty the section")

    grouped: dict[str, list[str]] = {name: [] for name in CATEGORIES}
    problems = []
    prs = merged_prs(commits)
    for pr in prs:
        link = f"[#{pr['number']}]({pr['url']})"
        entries, errors = changelog_entries(sections(pr["body"].replace("\r", "")).get("changelog", ""))
        errors += check_leaks([("its changelog", text) for _, text in entries])
        problems += [f"{pr['url']}: {error}" for error in errors]
        for category, text in entries:
            grouped[category].append(f"- {text} ({link})")
    if problems:
        fail("fix these PR descriptions, then run this again:\n  " + "\n  ".join(problems))
    grouped["Changed"] += bundled_updates(args.resolved_manifest)

    # A commit that reached main without a PR has no entry; say so instead of dropping it.
    merges = {pr["mergeCommit"]["oid"] for pr in prs}
    for line in git("log", "--first-parent", "--format=%H %s", f"{tag}..origin/main").splitlines():
        sha, _, subject = line.partition(" ")
        if sha not in merges and not RELEASE_SUBJECT.match(subject):
            print(f"warning: {sha[:8]} is not a PR's merge commit and gets no entry: {subject}", file=sys.stderr)

    section = "\n\n".join(f"### {name}\n\n" + "\n".join(lines) for name, lines in grouped.items() if lines)
    if not section:
        if args.skip_empty:
            return
        fail(f"nothing to report since {tag}, so there is nothing to release")
    print(section)
    if args.dry_run:
        return
    CHANGELOG.write_text(re.sub(r"^(## \[Unreleased\])[ \t]*\n+", lambda m: f"{m[1]}\n\n{section}\n\n", content, count=1, flags=re.M | re.I))
    git("commit", "--quiet", "-m", f"docs(changelog): entries since {tag}", "--", str(CHANGELOG))


if __name__ == "__main__":
    main()
