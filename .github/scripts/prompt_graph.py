#!/usr/bin/env python3
"""Draw which agents a prompt change reaches, as Markdown with Mermaid diagrams.

    uv run --no-project --with pyyaml python prompt_graph.py PACKAGE [--base origin/main]
        [--head HEAD] [--packages DIR]

PACKAGE is a git checkout. DIR holds checkouts of the other packages, read at their HEAD,
because a skill here is often loaded by an agent there. Each changed skill or agent gets its
own diagram, split when it is too large to read. The graph says who receives a change, not
how they will behave.
"""

from __future__ import annotations

import argparse
import re
import subprocess
import tomllib
from collections import defaultdict
from itertools import groupby
from pathlib import Path
from typing import NamedTuple

import yaml

MAX_NODES = 12
OPEN_PIECES = 4

LOADS, AVAILABLE, LAUNCHES = "always loads", "loads when needed", "can launch"
KINDS = (LOADS, AVAILABLE, LAUNCHES)
ARROWS = {LOADS: "==>", AVAILABLE: "-.->", LAUNCHES: "-->"}
COLORS = {"added": "#2da44e", "removed": "#cf222e"}

ITEM = re.compile(r"(agents|skills)/([\w-]+)(?:\.md$|/)")
MENTION = re.compile(r"`/([a-z][\w-]*)`")


class Edge(NamedTuple):
    """`agent` loads, or can launch, `item` ("skills/x" or "agents/y")."""

    agent: str
    item: str
    kind: str


class Link(NamedTuple):
    """An edge as one changed piece's diagram shows it: the node at its other end."""

    other: str
    kind: str
    status: str
    outgoing: bool


class Graph:
    def __init__(self) -> None:
        self.home: dict[str, str] = {}
        self.edges: set[Edge] = set()
        self.mentions: dict[str, set[str]] = defaultdict(set)

    def add_package(self, name: str, repo: Path, ref: str) -> None:
        paths = git(repo, "ls-tree", "-r", "--name-only", ref).splitlines()
        for path in paths:
            match = ITEM.match(path)
            if not match or not path.endswith(".md"):
                continue
            item = f"{match[1]}/{match[2]}"
            if path not in (f"{item}.md", f"{item}/SKILL.md") and "/resources/" not in path:
                continue
            self.home[item] = name
            text = git(repo, "show", f"{ref}:{path}")
            for skill in MENTION.findall(text):
                self.mentions[f"skills/{skill}"].add(item)
            if path == f"agents/{match[2]}.md":
                self.add_agent(match[2], yaml.safe_load(text.split("\n---", 1)[0]) or {})
        if "mars.toml" in paths:
            config = tomllib.loads(git(repo, "show", f"{ref}:mars.toml"))
            # A package can give another package's agent more skills or subagents.
            for agent, fields in config.get("package", {}).get("agents", {}).items():
                self.add_agent(agent, fields)

    def add_agent(self, agent: str, fields: dict) -> None:
        skills = fields.get("skills") or {}
        if isinstance(skills, list):
            skills = {"load": skills}
        for kind, folder, names in (
            (LOADS, "skills", skills.get("load")),
            (AVAILABLE, "skills", skills.get("available")),
            (LAUNCHES, "agents", fields.get("subagents")),
        ):
            for name in names or []:
                if name != "...":  # "keep the package's own list"
                    self.edges.add(Edge(f"agents/{agent}", f"{folder}/{name}", kind))


def git(repo: Path, *args: str) -> str:
    return subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True, text=True).stdout


def label(item: str) -> str:
    folder, name = item.split("/")
    return f"/{name}" if folder == "skills" else name


def changed_pieces(repo: Path, base: str, head: str, before: Graph, after: Graph) -> dict[str, str]:
    """Each skill or agent whose files or connections changed, with how."""
    pieces = {}
    for path in git(repo, "diff", "--name-only", "--no-renames", f"{base}...{head}").splitlines():
        if match := ITEM.match(path):
            pieces[f"{match[1]}/{match[2]}"] = "changed"
    # An overlay in mars.toml changes a connection without touching either end's file.
    for edge in before.edges ^ after.edges:
        if edge.agent not in pieces and edge.item not in pieces:
            pieces[edge.item] = "changed"
    for item in pieces:
        if item in after.home and item not in before.home:
            pieces[item] = "new"
        elif item in before.home and item not in after.home:
            pieces[item] = "removed"
    return pieces


def links(item: str, before: Graph, after: Graph) -> list[Link]:
    found = []
    for edge in before.edges | after.edges:
        status = "same" if edge in before.edges and edge in after.edges else "added" if edge in after.edges else "removed"
        if edge.item == item:
            found.append(Link(edge.agent, edge.kind, status, False))
        elif edge.agent == item and status != "same":
            found.append(Link(edge.item, edge.kind, status, True))
    return sorted(found, key=lambda link: (link.outgoing, KINDS.index(link.kind), link.other, link.status))


def split(found: list[Link], home: dict[str, str]) -> list[tuple[str, list[Link]]]:
    """Diagrams of at most MAX_NODES links: by package, then by kind, then by count."""
    parts = [("", found)]
    for name, key in (("in ", lambda link: home.get(link.other, "another package")), ("", lambda link: link.kind)):
        parts = [
            piece
            for title, group in parts
            for piece in (
                [(title, group)]
                if len(group) <= MAX_NODES
                else [
                    (f"{title}, {name}{value}".strip(", "), list(members))
                    for value, members in groupby(sorted(group, key=key), key=key)
                ]
            )
        ]
    return [
        (title, group[start : start + MAX_NODES])
        for title, group in parts
        for start in range(0, len(group), MAX_NODES)
    ]


def diagram(item: str, state: str, found: list[Link], home: dict[str, str]) -> str:
    lines = ["```mermaid", "flowchart LR", f'  P["{label(item)}<br/>{state}"]:::piece']
    ids: dict[str, str] = {}
    by_package = defaultdict(list)
    for link in found:
        if link.other not in ids:
            ids[link.other] = f"n{len(ids)}"
            by_package[home.get(link.other, "another package")].append(link.other)
    for number, (package, others) in enumerate(sorted(by_package.items())):
        lines.append(f'  subgraph g{number}["{package}"]')
        lines += [f'    {ids[other]}["{label(other)}"]' for other in others]
        lines.append("  end")
    styles = []
    for number, link in enumerate(found):
        # The text says it too, for readers who can't tell the colors apart.
        note = [] if link.status == "same" else [link.status]
        if link.outgoing:  # the one case where the arrow starts at the agent
            note.append(link.kind)
        text = f'|"{": ".join(note)}"|' if note else ""
        lines.append(f"  P {ARROWS[link.kind]}{text} {ids[link.other]}")
        if link.status != "same":
            styles.append(f"  linkStyle {number} stroke:{COLORS[link.status]},stroke-width:3px")
    lines += styles
    lines += ["  classDef piece fill:#f5a623,stroke:#8a5a00,color:#000", "```"]
    return "\n".join(lines)


def section(item: str, state: str, before: Graph, after: Graph, home: dict[str, str]) -> str:
    found = links(item, before, after)
    out = []
    parts = split(found, home)
    for number, (title, group) in enumerate(parts, 1):
        heading = f"`{label(item)}`" + (f" {title}" if title else "")
        if len(parts) > 1:
            heading += f" ({number} of {len(parts)})"
        out += [f"#### {heading}", diagram(item, state, group, home)]
    if not found:
        out += [f"#### `{label(item)}`", "No agent in these packages loads or launches it; people start it themselves, or another prompt names it."]
    named = sorted(label(other) for other in (after.mentions[item] if item.startswith("skills/") else set()) - {item})
    if named:
        out.append("Also named in " + ", ".join(f"`{name}`" for name in named) + ".")
    return "\n\n".join(out)


def report(repo: Path, name: str, base: str, head: str, others: dict[str, Path]) -> str:
    before, after = Graph(), Graph()
    for other, path in others.items():
        before.add_package(other, path, "HEAD")
        after.add_package(other, path, "HEAD")
    before.add_package(name, repo, git(repo, "merge-base", base, head).strip())
    after.add_package(name, repo, head)
    home = before.home | after.home

    pieces = changed_pieces(repo, base, head, before, after)
    intro = "### Which agents this change reaches\n\n"
    if not pieces:
        return intro + "None: no agent or skill changed."

    def reach(item: str) -> list[Link]:
        return [link for link in links(item, before, after) if not link.outgoing and link.status != "removed"]

    order = sorted(pieces, key=lambda item: (-len({link.other for link in reach(item)}), item))
    intro += (
        "Thick arrow: the agent always loads it. Dotted: it loads it when needed. Thin: it can launch it. "
        "Green: a new connection. Red: a removed one. This shows who receives the change, not how they will behave."
    )
    out = [intro]
    if len(order) > OPEN_PIECES:
        rows = ["| Changed | Always loaded by | Loaded when needed by | Can be launched by |", "|---|---:|---:|---:|"]
        for item in order:
            counts = [sum(link.kind == kind for link in reach(item)) for kind in KINDS]
            rows.append(f"| `{label(item)}` ({pieces[item]}) | " + " | ".join(map(str, counts)) + " |")
        out.append("\n".join(rows))
    drawn = [section(item, pieces[item], before, after, home) for item in order]
    out += drawn[:OPEN_PIECES]
    if rest := drawn[OPEN_PIECES:]:
        out.append(f"<details><summary>{len(rest)} more, with a smaller reach</summary>\n\n" + "\n\n".join(rest) + "\n\n</details>")
    return "\n\n".join(out)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("package", type=Path)
    parser.add_argument("--base", default="origin/main")
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--packages", type=Path, help="folder of the other packages' checkouts")
    args = parser.parse_args()

    name = tomllib.loads(git(args.package, "show", f"{args.head}:mars.toml"))["package"]["name"]
    others = {}
    if args.packages:
        others = {p.name: p for p in sorted(args.packages.iterdir()) if (p / "mars.toml").exists() and p.name != name}
    print(report(args.package, name, args.base, args.head, others))


if __name__ == "__main__":
    main()
