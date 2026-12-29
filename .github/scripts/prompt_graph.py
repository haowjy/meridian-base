#!/usr/bin/env python3
"""Draw how the prompt packages' agents, skills and subagents connect, as Markdown with Mermaid diagrams.

    uv run --no-project --with pyyaml python prompt_graph.py PACKAGE [--base origin/main]
        [--head HEAD] [--packages DIR] [--show now|before|changes ...] [--check]

PACKAGE is a git checkout. DIR holds checkouts of the other packages, read at their HEAD,
because a skill here is often loaded by an agent there. The report has three parts: every
connection as the change leaves it (now), the same before it, and what differs (changes).
It is drawn as if every package were installed, so what one package's mars.toml adds to
another's agent counts too. The graph says who receives a change, not how they will behave.

--check prints only the agents that can't start agents but are handed some by a skill they
load, and fails when the change adds one.
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
import tomllib
from collections import defaultdict
from copy import deepcopy
from graphlib import TopologicalSorter
from itertools import groupby
from pathlib import Path
from typing import NamedTuple

import yaml

PARTS = ("now", "before", "changes")
MAX_NODES = 12
OPEN_PIECES = 4

LOADS, AVAILABLE, LAUNCHES, RUNS_ON = "always loads", "loads when needed", "can launch", "can run on"
KINDS = (LOADS, AVAILABLE, LAUNCHES, RUNS_ON)
FOLDERS = {LOADS: "skills", AVAILABLE: "skills", LAUNCHES: "agents", RUNS_ON: "models"}
ARROWS = {LOADS: "==>", AVAILABLE: "-.->", LAUNCHES: "-->", RUNS_ON: "--o"}
USED_BY = {
    LOADS: "Always loaded by",
    AVAILABLE: "Loaded when needed by",
    LAUNCHES: "Can be launched by",
    RUNS_ON: "Agents that can run on it",
}
COLORS = {"added": "#2da44e", "removed": "#cf222e"}
LOOKS = (
    "  classDef agent fill:#0969da,stroke:#0a3069,color:#fff",
    "  classDef menu fill:#dafbe1,stroke:#1a7f37,color:#000",
    "  classDef hidden fill:#eaeef2,stroke:#57606a,color:#000,stroke-dasharray:4",
)
STATE_KEY = (
    "The diagrams show what is always loaded, step by step. Blue: an agent. Green: a skill people can start from the `/` menu. "
    "Gray, dashed: a skill hidden from it. In the tables, *via* names the loaded skill that brings something along."
)
KEEP = "..."  # in an overlay's list: what the layers below have

# An agent is one file; everything in a skill's folder belongs to it.
ITEM = re.compile(r"(?:(agents)/(?!README|AGENTS)([\w-]+)\.md$|(skills)/([\w-]+)/)")
PROMPT = re.compile(r"agents/[^/]+\.md$|skills/[^/]+/(?:SKILL\.md$|resources/.*\.md$)")
FRONTMATTER = re.compile(r"\A---\n(.*?)^---\s*$", re.S | re.M)
NAME = re.compile(r"[\w-]+")
MODEL_NAME = re.compile(r"[\w./:@-]+")  # an agent can list a full model ID too
MENTION = re.compile(r"`/([a-z][\w-]*)`")
ANY_TEXT = re.compile(r".*", re.S)
SPAWN_TOOL = {"agent", "subagent", "spawn_agent"}  # Mars reads all three as `agent`


class Edge(NamedTuple):
    """`source`, an agent or a skill, loads, launches or runs on `item` ("skills/x", "agents/y" or "models/z")."""

    source: str
    item: str
    kind: str


class Link(NamedTuple):
    """An edge as one changed piece's diagram shows it: the node at its other end."""

    other: str
    kind: str
    status: str
    outgoing: bool
    text: str


class Graph:
    """Every package's agents, skills and models. Call `settle` after the last `add_package`."""

    def __init__(self) -> None:
        self.home: dict[str, str] = {}
        self.names: dict[str, dict[str, list[str]]] = {}  # item -> kind -> what its own lists name
        self.edges: dict[Edge, str | None] = {}  # -> the loaded skill that brings it, None when listed directly
        self.mentions: dict[str, set[str]] = defaultdict(set)
        self.models: dict[str, dict] = {}
        self.words: dict[str, int] = {}
        self.appended: dict[str, list[str]] = {}
        self.hidden: set[str] = set()  # skills people can't start with /name
        self.no_spawn: set[str] = set()
        self.overlays: dict[str, dict] = {}
        self.dependencies: dict[str, set[str]] = {}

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
                fields = frontmatter(f"{name}/{path}", text)
                self.names[item] = names_in(f"{name}/{path}", fields)
                if item.startswith("skills/"):
                    if fields.get("user-invocable") is False:
                        self.hidden.add(item)
                elif cannot_spawn(fields):
                    self.no_spawn.add(item)
        if "mars.toml" in paths:
            config = tomllib.loads(git(repo, "show", f"{ref}:mars.toml"))
            for alias, fields in config.get("models", {}).items():
                self.home[f"models/{alias}"] = name
                self.models[f"models/{alias}"] = fields
            self.overlays[name] = config.get("package", {}).get("agents", {})
            self.dependencies[name] = set(config.get("dependencies", {}))

    def settle(self) -> None:
        """Apply what packages add to each other's agents, then follow what loaded skills bring."""
        # A package's overlay goes on top of its dependencies'.
        for package in TopologicalSorter(self.dependencies).static_order():
            for name, fields in self.overlays.get(package, {}).items():
                agent, source = f"agents/{name}", f"{package}/mars.toml"
                if agent not in self.names:
                    continue  # `mars check` reports it
                skills = fields.get("skills", {})
                for kind, key in ((LOADS, "load"), (AVAILABLE, "available")):
                    if key in skills:
                        self.names[agent][kind] = overlay(source, skills[key], self.names[agent][kind])
                if extra := fields.get("append-instructions"):
                    lines = [extra] if isinstance(extra, str) else extra
                    self.appended[agent] = overlay(source, lines, self.appended.get(agent, []), ANY_TEXT)
        for item, names in self.names.items():
            found = expand(names, self.names) if item.startswith("agents/") else {
                (kind, name): None for kind in KINDS for name in names[kind]
            }
            for (kind, name), via in found.items():
                self.edges[Edge(item, f"{FOLDERS[kind]}/{name}", kind)] = via

    def words_at_start(self, agent: str) -> int:
        """The agent's own text, what mars.toml appends to it, and every skill it starts with; their resources load later."""
        loaded = [edge.item for edge in self.edges if edge.source == agent and edge.kind == LOADS]
        appended = sum(len(line.split()) for line in self.appended.get(agent, []))
        return self.words[agent] + appended + sum(self.words.get(item, 0) for item in loaded)

    def route(self, edge: Edge) -> list[str]:
        """The skills between an agent and what it gets through them, the agent's own first."""
        steps = []
        while via := self.edges[edge]:
            steps.insert(0, via)
            edge = Edge(edge.source, via, LOADS)
        return steps

    def leaks(self) -> list[Edge]:
        """Agents that can't start agents, each with one that a skill it loads hands it."""
        return sorted(
            edge for edge, via in self.edges.items() if via and edge.kind == LAUNCHES and edge.source in self.no_spawn
        )


def expand(own: dict[str, list[str]], skills: dict[str, dict[str, list[str]]]) -> dict[tuple[str, str], str | None]:
    """What an agent has once its loaded skills bring in theirs, each with the skill that brought it.

    Mars 0.56.14's rule (`mars_schema::skill_graph::expand`): breadth first, a loaded skill adds
    its `load`, `available` and `subagents`; an available one adds nothing until it is loaded; a
    skill that is loaded is not also available.
    """
    found: dict[tuple[str, str], str | None] = {(kind, name): None for kind in KINDS for name in own[kind]}
    queue = list(own[LOADS])
    for skill in queue:
        for kind in (LOADS, AVAILABLE, LAUNCHES):
            for name in skills.get(f"skills/{skill}", {}).get(kind, []):
                if (kind, name) not in found:
                    found[kind, name] = f"skills/{skill}"
                    if kind == LOADS:
                        queue.append(name)
    return {(kind, name): via for (kind, name), via in found.items() if kind != AVAILABLE or (LOADS, name) not in found}


def names_in(source: str, fields: dict) -> dict[str, list[str]]:
    """What an agent's or a skill's frontmatter lists, by kind."""
    skills = fields.get("skills") or {}
    if isinstance(skills, list):
        skills = {"load": skills}
    if not isinstance(skills, dict):
        fail(f"{source}: `skills` is neither a list nor `load` and `available` lists")
    models = fields.get("models")
    if isinstance(models, list):
        models = [entry.get("model") if isinstance(entry, dict) else entry for entry in models]
    lists = {LOADS: skills.get("load"), AVAILABLE: skills.get("available"), LAUNCHES: fields.get("subagents"), RUNS_ON: models}
    for kind, names in lists.items():
        lists[kind] = names = names or []
        if not isinstance(names, list):
            fail(f"{source}: '{kind}' is not a list")
        for name in names:
            check_name(source, name, MODEL_NAME if kind == RUNS_ON else NAME)
    return lists


def overlay(source: str, items: list, below: list[str], allowed: re.Pattern = NAME) -> list[str]:
    """`items`, a list in a package's mars.toml, on top of the list `below`."""
    if not isinstance(items, list):
        fail(f"{source}: an agent's added skills or instructions are not a list")
    drops = {item.get("skill") for item in items if isinstance(item, dict)}
    named = drops | {item for item in items if isinstance(item, str)}
    out = []
    for item in items:
        if item == KEEP:
            out += [name for name in below if name not in named]
        elif not isinstance(item, dict):
            check_name(source, item, allowed)
            out.append(item)
    return out


def cannot_spawn(fields: dict) -> bool:
    """Whether an agent's profile keeps it from starting agents, in its tools or as a Meridian CLI capability."""
    tools = fields.get("tools") or {}
    if isinstance(tools, dict):
        rule = next((action for tool, action in tools.items() if str(tool).lower() in SPAWN_TOOL), tools.get("*"))
        if rule == "deny":
            return True
    hosts = [fields, *(fields.get("harness-overrides") or {}).values()]
    return any(((host or {}).get("capabilities") or {}).get("spawn") is False for host in hosts)


def check_name(source: str, name: object, allowed: re.Pattern) -> None:
    if not isinstance(name, str) or not allowed.fullmatch(name):
        fail(f"{source}: a listed name is not a plain name")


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


def package_name(repo: Path, ref: str) -> str:
    return tomllib.loads(git(repo, "show", f"{ref}:mars.toml"))["package"]["name"]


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
    listed = [{edge for edge, via in graph.edges.items() if via is None} for graph in (before, after)]
    for edge in listed[0] ^ listed[1]:
        if edge.source not in pieces and edge.item not in pieces:
            pieces[edge.item] = "changed"
    for item in pieces:
        if item in after.home and item not in before.home:
            pieces[item] = "new"
        elif item in before.home and item not in after.home:
            pieces[item] = "removed"
    return pieces


def links(item: str, before: Graph, after: Graph) -> list[Link]:
    found = []
    for edge in before.edges.keys() | after.edges.keys():
        outgoing = edge.source == item
        if not outgoing and edge.item != item:
            continue
        old, new = before.edges.get(edge), after.edges.get(edge)
        by = f"via {label(new)}" if new else ""
        if edge not in before.edges:
            status, text = "added", f"added {by}".strip()
        elif edge not in after.edges:
            status, text = "removed", "removed"
        else:
            status, text = "same", by if old == new else f"now {by or 'listed directly'}"
        if outgoing and status == "same":
            continue
        found.append(Link(edge.item if outgoing else edge.source, edge.kind, status, outgoing, text))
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
        text = f'|"{link.text}"|' if link.text else ""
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
        out += [f"##### {heading}", diagram(item, state, group, home)]
    if not found:
        alone = (
            "No agent in these packages lists it; people pick it themselves."
            if item.startswith("models/")
            else "No agent in these packages loads or launches it; people start it themselves, or another prompt names it."
        )
        out += [f"##### `{label(item)}`", alone]
    named = sorted(label(other) for other in (after.mentions[item] if item.startswith("skills/") else set()) - {item})
    if named:
        out.append("Also named in " + ", ".join(f"`{name}`" for name in named) + ".")
    return "\n\n".join(out)


def load_diagram(graph: Graph, items: list[str]) -> str:
    """What `items` always load, step by step."""
    edges = sorted(edge for edge, via in graph.edges.items() if edge.source in items and edge.kind == LOADS and via is None)
    if not edges:
        return ""
    ids = {item: f"n{number}" for number, item in enumerate(sorted({end for edge in edges for end in edge[:2]}))}
    lines = ["```mermaid", "flowchart LR"]
    for item, node in ids.items():
        look = "agent" if item.startswith("agents/") else "hidden" if item in graph.hidden else "menu"
        lines.append(f'  {node}["{label(item)}"]:::{look}')
    lines += [f"  {ids[edge.source]} {ARROWS[LOADS]} {ids[edge.item]}" for edge in edges]
    lines += [*LOOKS, "```"]
    return "\n".join(lines)


def state(graph: Graph, package: str) -> str:
    """One package's agents and skills, with everything each one gets."""
    items = sorted(item for item, home in graph.home.items() if home == package and item in graph.names)
    if not items:
        return ""

    def lists(item: str, kind: str) -> str:
        groups: dict[str | None, list[str]] = defaultdict(list)
        for edge, via in graph.edges.items():
            if edge.source == item and edge.kind == kind:
                groups[via].append(f"`{label(edge.item)}`")
        return "<br>".join((f"via `{label(via)}`: " if via else "") + ", ".join(names) for via, names in groups.items())

    out = [f"#### {package}", load_diagram(graph, items)]
    agents = [item for item in items if item.startswith("agents/")]
    if agents:
        rows = ["| Agent | Starts with | Words | Loads when needed | Can launch |", "|---|---|---:|---|---|"]
        for agent in agents:
            launches = lists(agent, LAUNCHES) or ("can't start agents" if agent in graph.no_spawn else "")
            rows.append(f"| `{label(agent)}` | {lists(agent, LOADS)} | {graph.words_at_start(agent):,} | {lists(agent, AVAILABLE)} | {launches} |")
        out.append("\n".join(rows))
    skills = [item for item in items if item.startswith("skills/")]
    if skills:
        rows = ["| Skill | In the `/` menu | Brings along | Names for when needed | Hands work to |", "|---|---|---|---|---|"]
        for skill in skills:
            menu = "hidden" if skill in graph.hidden else "yes"
            rows.append(f"| `{label(skill)}` | {menu} | {lists(skill, LOADS)} | {lists(skill, AVAILABLE)} | {lists(skill, LAUNCHES)} |")
        out.append("\n".join(rows))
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
        "#### What agents read at the start\n\n"
        "Each agent's own prompt and every skill it starts with, for the agents whose total changes.\n\n"
        + "\n".join(rows)
    )


def moves(before: Graph, after: Graph) -> str:
    """What each agent ends up with that it didn't have, and the reverse, cascades included."""
    rows = []
    for agent in sorted(before.names.keys() & after.names.keys()):
        if not agent.startswith("agents/"):
            continue
        old, new = ({edge: via for edge, via in graph.edges.items() if edge.source == agent} for graph in (before, after))

        def cell(edges: dict[Edge, str | None], other: dict[Edge, str | None]) -> str:
            groups: dict[str, list[str]] = defaultdict(list)
            for edge in sorted(edges.keys() - other.keys(), key=lambda edge: (KINDS.index(edge.kind), edge.item)):
                via = edges[edge]
                groups[edge.kind + (f", via `{label(via)}`" if via else "")].append(f"`{label(edge.item)}`")
            return "<br>".join(f"{how}: {', '.join(names)}" for how, names in groups.items())

        if old.keys() != new.keys():
            rows.append(f"| `{label(agent)}` | {cell(new, old)} | {cell(old, new)} |")
    if not rows:
        return ""
    return "#### What agents gain and lose\n\n" + "\n".join(["| Agent | Gains | Loses |", "|---|---|---|", *rows])


def menu(before: Graph, after: Graph) -> str:
    """Skills that enter or leave the `/` menu."""

    def shown(graph: Graph) -> set[str]:
        return {item for item in graph.names if item.startswith("skills/")} - graph.hidden

    lines = [
        f"- {what}: " + ", ".join(f"`{label(item)}`" for item in sorted(items))
        for what, items in (("Now in it", shown(after) - shown(before)), ("No longer in it", shown(before) - shown(after)))
        if items
    ]
    return "#### The `/` menu\n\n" + "\n".join(lines) if lines else ""


def leak_report(before: Graph, after: Graph) -> tuple[str, bool]:
    """Every agent handed subagents it can't start, and whether this change adds one."""
    leaks = after.leaks()
    if not leaks:
        return "", False
    old = set(before.leaks())
    lines = [
        "- " + " → ".join(f"`{label(item)}`" for item in [leak.source, *after.route(leak), leak.item])
        + ("" if leak in old else " (**new**)")
        for leak in leaks
    ]
    return (
        "### Agents handed subagents they must not start\n\n"
        "These agents' profiles keep them from starting agents, but a skill they load lists `subagents`, "
        "and that lets them. Take the name out of the skill, or stop loading the skill.\n\n" + "\n".join(lines),
        any(leak not in old for leak in leaks),
    )


def load(repo: Path, name: str, base: str, head: str, others: dict[str, Path]) -> tuple[Graph, Graph]:
    before = Graph()
    for other, path in others.items():
        before.add_package(other, path, "HEAD")
    after = deepcopy(before)
    before.add_package(name, repo, git(repo, "merge-base", base, head).strip())
    after.add_package(name, repo, head)
    before.settle()
    after.settle()
    return before, after


def states(graph: Graph, title: str) -> str:
    """Every package's connections, folded."""
    parts = [part for package in sorted(set(graph.home.values())) if (part := state(graph, package))]
    return f"### {title}\n\n<details><summary>Every agent and skill in the {len(parts)} packages</summary>\n\n" + STATE_KEY + "\n\n" + "\n\n".join(parts) + "\n\n</details>"


def changes(repo: Path, base: str, head: str, before: Graph, after: Graph) -> str:
    home = before.home | after.home

    pieces = changed_pieces(repo, base, head, before, after)
    intro = "#### Which agents this change reaches\n\n"
    if not pieces:
        return "### Changes\n\nNone: no agent, skill or model changed."

    def reach(item: str) -> list[Link]:
        return [
            link
            for link in links(item, before, after)
            if link.other.startswith("agents/") and not link.outgoing and link.status != "removed"
        ]

    order = sorted(pieces, key=lambda item: (-len({link.other for link in reach(item)}), item))
    intro += (
        "Arrows run from an agent or a skill to what it uses. Thick: always loads it. Dotted: loads it when needed. Thin: can launch it. Round end: can run on it. *Via*: brought along by that skill. "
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
    tables = [table for table in (moves(before, after), menu(before, after), sizes(before, after)) if table]
    out = ["### Changes", *tables, *out]
    return "\n\n".join(out)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("package", type=Path)
    parser.add_argument("--base", default="origin/main")
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--packages", type=Path, help="folder of the other packages' checkouts")
    parser.add_argument("--show", nargs="+", choices=PARTS, default=PARTS, help="the parts of the report to print")
    parser.add_argument("--check", action="store_true", help="only look for agents handed subagents they must not start")
    args = parser.parse_args()

    name = package_name(args.package, args.head)
    others = {}
    if args.packages:
        checkouts = [path for path in sorted(args.packages.iterdir()) if (path / "mars.toml").exists()]
        # By the name inside: a worktree's folder is named after its branch.
        others = {other: path for path in checkouts if (other := package_name(path, "HEAD")) != name}
        if not others:
            fail(f"{args.packages}: no other package is checked out there")
    before, after = load(args.package, name, args.base, args.head, others)
    leaks, new = leak_report(before, after)
    if args.check:
        print(leaks or "No agent is handed subagents it must not start.")
        sys.exit(new)
    parts = {
        "now": lambda: states(after, "Now"),
        "before": lambda: "### Before\n\nThe same as now." if states(before, "") == states(after, "") and "now" in args.show else states(before, "Before"),
        "changes": lambda: changes(args.package, args.base, args.head, before, after),
    }
    print("\n\n".join(filter(None, [leaks, *(parts[part]() for part in PARTS if part in args.show)])))


if __name__ == "__main__":
    main()
