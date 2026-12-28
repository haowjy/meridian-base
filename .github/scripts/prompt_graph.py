#!/usr/bin/env python3
"""Draw which agents a prompt change reaches, as Markdown with Mermaid diagrams.

    uv run --no-project --with pyyaml python prompt_graph.py PACKAGE [--base origin/main]
        [--head HEAD] [--packages DIR]

PACKAGE is a git checkout. DIR holds checkouts of the other packages, read at their HEAD,
because a skill here is often loaded by an agent there. Each changed skill, agent or model
name gets its own diagram, split when it is too large to read. It is drawn as if every package were
installed, so what one package's mars.toml adds to another's agent counts too. The graph says who receives a change, not
how they will behave.
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
import tomllib
from collections import defaultdict
from copy import deepcopy
from itertools import groupby
from pathlib import Path
from typing import NamedTuple

import yaml

MAX_NODES = 12
OPEN_PIECES = 4

LOADS, AVAILABLE, LAUNCHES, RUNS_ON = "always loads", "loads when needed", "can launch", "can run on"
KINDS = (LOADS, AVAILABLE, LAUNCHES, RUNS_ON)
ARROWS = {LOADS: "==>", AVAILABLE: "-.->", LAUNCHES: "-->", RUNS_ON: "--o"}
USED_BY = {
    LOADS: "Always loaded by",
    AVAILABLE: "Loaded when needed by",
    LAUNCHES: "Can be launched by",
    RUNS_ON: "Agents that can run on it",
}
COLORS = {"added": "#2da44e", "removed": "#cf222e"}

# An agent is one file; everything in a skill's folder belongs to it.
ITEM = re.compile(r"(?:(agents)/(?!README|AGENTS)([\w-]+)\.md$|(skills)/([\w-]+)/)")
PROMPT = re.compile(r"agents/[^/]+\.md$|skills/[^/]+/(?:SKILL\.md$|resources/.*\.md$)")
FRONTMATTER = re.compile(r"\A---\n(.*?)^---\s*$", re.S | re.M)
NAME = re.compile(r"[\w-]+")
MODEL_NAME = re.compile(r"[\w./:@-]+")  # an agent can list a full model ID too
MENTION = re.compile(r"`/([a-z][\w-]*)`")


class Edge(NamedTuple):
    """`agent` loads, launches or runs on `item` ("skills/x", "agents/y" or "models/z")."""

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
        self.models: dict[str, dict] = {}
        self.words: dict[str, int] = {}
        self.appended: dict[str, str] = defaultdict(str)

    def add_package(self, name: str, repo: Path, ref: str) -> None:
        paths = git(repo, "ls-tree", "-r", "--name-only", ref).splitlines()
        for path in paths:
            item = item_of(path)
            if not item or not PROMPT.match(path):
                continue
            self.home[item] = name
            text = git(repo, "show", f"{ref}:{path}")
            for skill in MENTION.findall(text):
                self.mentions[f"skills/{skill}"].add(item)
            if path in (f"{item}.md", f"{item}/SKILL.md"):
                self.words[item] = len(FRONTMATTER.sub("", text.replace("\r", ""), count=1).split())
            if item.startswith("agents/"):
                self.add_agent(f"{name}/{path}", item.removeprefix("agents/"), frontmatter(f"{name}/{path}", text))
        if "mars.toml" in paths:
            config = tomllib.loads(git(repo, "show", f"{ref}:mars.toml"))
            for alias, fields in config.get("models", {}).items():
                self.home[f"models/{alias}"] = name
                self.models[f"models/{alias}"] = fields
            # A package can give another package's agent more skills or subagents.
            for agent, fields in config.get("package", {}).get("agents", {}).items():
                self.add_agent(f"{name}/mars.toml", agent, fields)
                extra = fields.get("append-instructions") or []
                for line in [extra] if isinstance(extra, str) else extra:
                    if line != "...":
                        self.appended[f"agents/{agent}"] += f"{line}\n"

    def add_agent(self, source: str, agent: str, fields: dict) -> None:
        if not NAME.fullmatch(agent):
            fail(f"{source}: an agent's name is not plain letters, digits, - and _")
        skills = fields.get("skills") or {}
        if isinstance(skills, list):
            skills = {"load": skills}
        if not isinstance(skills, dict):
            fail(f"{source}: `skills` is neither a list nor `load` and `available` lists")
        models = fields.get("models")
        if isinstance(models, list):
            models = [entry.get("model") if isinstance(entry, dict) else entry for entry in models]
        for kind, folder, names in (
            (LOADS, "skills", skills.get("load")),
            (AVAILABLE, "skills", skills.get("available")),
            (LAUNCHES, "agents", fields.get("subagents")),
            (RUNS_ON, "models", models),
        ):
            if not isinstance(names or [], list):
                fail(f"{source}: '{kind}' is not a list")
            for name in names or []:
                if name == "...":  # "keep the package's own list"
                    continue
                if not isinstance(name, str) or not (MODEL_NAME if kind == RUNS_ON else NAME).fullmatch(name):
                    fail(f"{source}: a name under '{kind}' is not a plain name")
                self.edges.add(Edge(f"agents/{agent}", f"{folder}/{name}", kind))


    def words_at_start(self, agent: str) -> int:
        """The agent's own text, what mars.toml appends to it, and the skills it always loads; their resources load later."""
        loaded = {edge.item for edge in self.edges if edge.agent == agent and edge.kind == LOADS}
        return self.words[agent] + len(self.appended.get(agent, "").split()) + sum(self.words.get(item, 0) for item in loaded)


def fail(message: str) -> None:
    # Skipping what can't be read would draw connections as missing.
    sys.exit(f"prompt_graph: {message}")


def item_of(path: str) -> str | None:
    match = ITEM.match(path)
    return "/".join(part for part in match.groups() if part) if match else None


def frontmatter(source: str, text: str) -> dict:
    match = FRONTMATTER.match(text.replace("\r", ""))
    try:
        fields = yaml.safe_load(match[1]) if match else None
    except yaml.YAMLError:
        fields = None
    if not isinstance(fields, dict):
        fail(f"{source}: no readable frontmatter")
    return fields


def git(repo: Path, *args: str) -> str:
    return subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True, text=True).stdout


def label(item: str) -> str:
    folder, name = item.split("/", 1)
    return f"/{name}" if folder == "skills" else name


def changed_pieces(repo: Path, base: str, head: str, before: Graph, after: Graph) -> dict[str, str]:
    """Each skill, agent or model whose definition or connections changed, with how."""
    pieces = {}
    for path in git(repo, "diff", "--name-only", "--no-renames", f"{base}...{head}").splitlines():
        if item := item_of(path):
            pieces[item] = "changed"
    for agent in before.appended.keys() | after.appended.keys():
        if before.appended.get(agent) != after.appended.get(agent):
            pieces[agent] = "changed"
    for model in before.models.keys() | after.models.keys():
        if before.models.get(model) != after.models.get(model):
            pieces[model] = "changed"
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
        text = "" if link.status == "same" else f'|"{link.status}"|'
        agent, target = ("P", ids[link.other]) if link.outgoing else (ids[link.other], "P")
        lines.append(f"  {agent} {ARROWS[link.kind]}{text} {target}")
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
        alone = (
            "No agent in these packages lists it; people pick it themselves."
            if item.startswith("models/")
            else "No agent in these packages loads or launches it; people start it themselves, or another prompt names it."
        )
        out += [f"#### `{label(item)}`", alone]
    named = sorted(label(other) for other in (after.mentions[item] if item.startswith("skills/") else set()) - {item})
    if named:
        out.append("Also named in " + ", ".join(f"`{name}`" for name in named) + ".")
    return "\n\n".join(out)


def sizes(before: Graph, after: Graph) -> str:
    """What each agent reads before its first task, where this change moves it."""
    changes = []
    for agent in after.words:
        if agent.startswith("agents/"):
            old = before.words_at_start(agent) if agent in before.words else 0
            new = after.words_at_start(agent)
            if old != new:
                changes.append((agent, old, new))
    if not changes:
        return ""
    changes.sort(key=lambda change: (-abs(change[2] - change[1]), change[0]))
    rows = ["| Agent | Words before | Words after | Change |", "|---|---:|---:|---:|"]
    for agent, old, new in changes:
        change = f"{new - old:+,} ({(new - old) / old:+.1%})" if old else "new"
        rows.append(f"| `{label(agent)}` | {old:,} | {new:,} | {change} |")
    return (
        "### What agents read at the start\n\n"
        "Each agent's own prompt and the skills it always loads, for the agents whose total changes.\n\n"
        + "\n".join(rows)
    )


def report(repo: Path, name: str, base: str, head: str, others: dict[str, Path]) -> str:
    before = Graph()
    for other, path in others.items():
        before.add_package(other, path, "HEAD")
    after = deepcopy(before)
    before.add_package(name, repo, git(repo, "merge-base", base, head).strip())
    after.add_package(name, repo, head)
    home = before.home | after.home

    pieces = changed_pieces(repo, base, head, before, after)
    intro = "### Which agents this change reaches\n\n"
    if not pieces:
        return intro + "None: no agent, skill or model changed."

    def reach(item: str) -> list[Link]:
        return [link for link in links(item, before, after) if not link.outgoing and link.status != "removed"]

    order = sorted(pieces, key=lambda item: (-len({link.other for link in reach(item)}), item))
    intro += (
        "Arrows run from an agent to what it uses. Thick: always loads it. Dotted: loads it when needed. Thin: can launch it. Round end: can run on it. "
        "Green: a new connection. Red: a removed one. This shows who receives the change, not how they will behave."
    )
    out = [intro]
    if len(order) > OPEN_PIECES:
        counts = {item: [sum(link.kind == kind for link in reach(item)) for kind in KINDS] for item in order}
        used = [n for n in range(len(KINDS)) if any(row[n] for row in counts.values())]
        rows = ["| Changed |" + "".join(f" {USED_BY[KINDS[n]]} |" for n in used), "|---|" + "---:|" * len(used)]
        rows += [f"| `{label(item)}` ({pieces[item]}) |" + "".join(f" {counts[item][n]} |" for n in used) for item in order]
        out.append("\n".join(rows))
    drawn = [section(item, pieces[item], before, after, home) for item in order]
    out += drawn[:OPEN_PIECES]
    if rest := drawn[OPEN_PIECES:]:
        out.append(f"<details><summary>{len(rest)} more, with a smaller reach</summary>\n\n" + "\n\n".join(rest) + "\n\n</details>")
    if table := sizes(before, after):
        out.insert(0, table)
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
