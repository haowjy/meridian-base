#!/usr/bin/env python3
"""Draw how the prompt packages' agents, skills and subagents connect, as Markdown with Mermaid diagrams.

    uv run --no-project --with pyyaml python prompt_graph.py PACKAGE [--base origin/main]
        [--head HEAD] [--packages DIR] [--show now|before|changes ...]
        [--agent NAME ...]

PACKAGE is a git checkout. DIR holds checkouts of the other packages, read at their HEAD,
because a skill here is often loaded by an agent there. The report has three parts: every
connection as the change leaves it (now), the same before it, and what differs (changes).
It is drawn as if every package were installed, so what one package's mars.toml adds to
another's agent counts too. The graph says who receives a change, not how they will behave.

--agent draws only the agents named, one by one, each with everything it gets; `all` draws
every agent. An agent that a skill lets start agents, when it couldn't before the change or
its tools say `agent: deny`, is listed first for a person to confirm.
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
COMMENT_LIMIT = 65_000  # GitHub refuses one over 65,536 characters

LOADS, AVAILABLE, LAUNCHES, RUNS_ON = "always loads", "loads when needed", "can launch", "can run on"
KINDS = (LOADS, AVAILABLE, LAUNCHES, RUNS_ON)
FOLDERS = {LOADS: "skills", AVAILABLE: "skills", LAUNCHES: "agents", RUNS_ON: "models"}
ARROWS = {LOADS: "==>", AVAILABLE: "-.->", LAUNCHES: "-->", RUNS_ON: "--o"}
USED_BY = {
    LOADS: "always loaded by",
    AVAILABLE: "loaded when needed by",
    LAUNCHES: "can be launched by",
    RUNS_ON: "can be run on by",
}
COLORS = {"added": "#2da44e", "removed": "#cf222e"}
LOOKS = (
    "  classDef lead fill:#8250df,stroke:#3c1e70,color:#fff",
    "  classDef agent fill:#0969da,stroke:#0a3069,color:#fff",
    "  classDef menu fill:#dafbe1,stroke:#1a7f37,color:#000",
    "  classDef hidden fill:#eaeef2,stroke:#57606a,color:#000,stroke-dasharray:4",
)
KEY = (
    "Open a lead (purple) to see everything it gets, each thing drawn from what brings it, and the agents it can launch (blue) with the skills they start with. "
    "Thick arrow: always loaded. Dotted: loaded when needed. Thin: an agent it can launch. Green: skills in the `/` menu, for people to start. "
    "Gray, dashed: skills hidden from that menu. Things that arrive the same way share a box."
)
WIDE = '%%{init: {"flowchart": {"wrappingWidth": 400}}}%%'  # keeps a name on one line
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
        self.gets: dict[str, dict[Edge, str | None]] = defaultdict(dict)  # the same, by the agent or skill that gets them
        self.mentions: dict[str, set[str]] = defaultdict(set)
        self.models: dict[str, dict] = {}
        self.words: dict[str, int] = {}
        self.appended: dict[str, list[str]] = {}
        self.hidden: set[str] = set()  # skills people can't start with /name
        self.denied: set[str] = set()  # agents whose tools say `agent: deny`
        self.leads: set[str] = set()  # agents people start themselves, `mode: primary`
        self.may_spawn: dict[str, bool] = {}  # what an agent's profile settles, whatever its `subagents`
        self.overlays: dict[str, dict] = {}
        self.dependencies: dict[str, set[str]] = {}

    def add_package(self, name: str, repo: Path, ref: str) -> None:
        paths = git(repo, "ls-tree", "-r", "--name-only", ref).splitlines()
        package_tools: dict = {}
        if "mars.toml" in paths:
            config = tomllib.loads(git(repo, "show", f"{ref}:mars.toml"))
            for alias, fields in config.get("models", {}).items():
                self.home[f"models/{alias}"] = name
                self.models[f"models/{alias}"] = fields
            package = config.get("package", {})
            package_tools = package.get("tools", {})
            self.overlays[name] = package.get("agents", {})
            self.dependencies[name] = set(config.get("dependencies", {}))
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
                else:
                    tools = {**tool_rules(package_tools), **tool_rules(fields.get("tools"))}
                    if tools.get("agent", tools.get("*")) == "deny":
                        self.denied.add(item)
                    cli = (fields.get("harness-overrides") or {}).get("meridian-cli") or {}
                    spawn = (cli.get("capabilities") or {}).get("spawn")
                    if fields.get("mode") == "primary":
                        self.leads.add(item)
                    if spawn is not None or item in self.leads:
                        self.may_spawn[item] = spawn is not False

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
                if (extra := fields.get("append-instructions", fields.get("append_instructions"))) is not None:
                    lines = [extra] if isinstance(extra, str) else extra
                    self.appended[agent] = overlay(source, lines, self.appended.get(agent, []), ANY_TEXT)
        for item, names in self.names.items():
            found = expand(names, self.names) if item.startswith("agents/") else {
                (kind, name): None for kind in KINDS for name in names[kind]
            }
            for (kind, name), via in found.items():
                edge = Edge(item, f"{FOLDERS[kind]}/{name}", kind)
                self.edges[edge] = self.gets[item][edge] = via

    def words_at_start(self, agent: str) -> int:
        """The agent's own text, what mars.toml appends to it, and every skill it starts with; their resources load later."""
        loaded = [edge.item for edge in self.gets[agent] if edge.kind == LOADS]
        appended = sum(len(line.split()) for line in self.appended.get(agent, []))
        return self.words[agent] + appended + sum(self.words.get(item, 0) for item in loaded)

    def route(self, edge: Edge) -> list[str]:
        """The skills between an agent and what it gets through them, the agent's own first."""
        steps = []
        while via := self.edges[edge]:
            steps.insert(0, via)
            edge = Edge(edge.source, via, LOADS)
        return steps

    def can_spawn(self, agent: str) -> bool:
        """The Meridian CLI's rule (`resolve_spawn_access`): the profile's setting, else whether it has subagents at all.

        Its tools' `agent: deny` doesn't count there; other apps go by that.
        """
        has_subagents = any(edge.kind == LAUNCHES for edge in self.gets[agent])
        return self.may_spawn.get(agent, has_subagents)

    def drawn(self, agent: str) -> set[Edge]:
        """The arrows of an agent's diagram: each thing it gets, from what brings it. A lead's agents bring the skills they start with."""
        own = {Edge(via or agent, edge.item, edge.kind) for edge, via in self.gets[agent].items()}
        team = [edge.item for edge in own if edge.kind == LAUNCHES] if agent in self.leads else []
        return own | {edge for member in team for edge in self.gets[member] if edge.kind == LOADS}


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


def tool_rules(tools: object) -> dict[str, object]:
    """A `tools` table by the name Mars gives each tool, where that is about starting agents."""
    named = ((str(tool).lower(), action) for tool, action in (tools.items() if isinstance(tools, dict) else ()))
    return {"agent" if tool in SPAWN_TOOL else tool: action for tool, action in named}


def check_name(source: str, name: object, allowed: re.Pattern) -> None:
    if not isinstance(name, str) or not allowed.fullmatch(name):
        fail(f"{source}: a listed name is not a plain name")


def fail(message: str) -> None:
    # Skipping what can't be read would draw connections as missing.
    sys.exit(f"prompt_graph: {message}")


def agents_in(*graphs: Graph) -> list[str]:
    return sorted({item for graph in graphs for item in graph.names if item.startswith("agents/")})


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


def lists(graph: Graph, item: str, kind: str) -> str:
    """What `item` gets of one kind, as a table cell, grouped by the skill that brings it."""
    groups: dict[str | None, list[str]] = defaultdict(list)
    for edge, via in graph.gets[item].items():
        if edge.kind == kind:
            groups[via].append(f"`{label(edge.item)}`")
    return "<br>".join((f"via `{label(via)}`: " if via else "") + ", ".join(names) for via, names in groups.items())


def summary(graph: Graph, agent: str) -> str:
    """An agent's name and what its diagram can't show."""
    text = f"{graph.words_at_start(agent):,} words at the start"
    if not graph.can_spawn(agent):
        text += ", can't start agents"
    return text


def fold(title: str, *body: str) -> str:
    return "\n\n".join([f"<details><summary>{title}</summary>", *body, "</details>"])


def agent_diagram(agent: str, before: Graph, after: Graph) -> str:
    """Everything one agent gets, each thing drawn from what brings it, with what differs in color.

    Things that arrive the same way and bring nothing themselves share a box, so a lead's forty
    don't make forty arrows. A lead's agents each have their own, with the skills they start with.
    """

    old, new = before.drawn(agent), after.drawn(agent)
    bringers = {edge.source for edge in old | new}
    hidden = after.hidden | (before.hidden - after.names.keys())
    boxes: dict[tuple, list[str]] = defaultdict(list)
    for edge in sorted(old | new, key=lambda edge: (edge.source != agent, edge.source, KINDS.index(edge.kind), edge.item)):
        teammate = edge.source.startswith("agents/") and edge.source != agent
        kept = all(Edge(edge.source if teammate else agent, edge.item, edge.kind) in graph.edges for graph in (before, after))
        if edge in old and edge in new:
            status = "same"
        elif kept:  # it has it either way, through something else: one arrow, not a loss and a gain
            status = "" if edge not in new else "same" if teammate else "moved"
        else:
            status = "added" if edge in new else "removed"
        if not status or (edge.kind == RUNS_ON and status == "same"):
            continue
        look = "agent" if edge.item.startswith("agents/") else "hidden" if edge.item in hidden else "menu" if edge.item.startswith("skills/") else ""
        alone = edge.item if edge.item in bringers and not teammate else ""
        boxes[edge.source, edge.kind, status, look, alone].append(label(edge.item))
    ids = {agent: "n0"}
    lines = ["```mermaid", WIDE, "flowchart LR", f'  n0["{label(agent)}"]:::{"lead" if agent in after.leads | before.leads else "agent"}']
    arrows, styles = [], []
    for number, ((source, kind, status, look, alone), names) in enumerate(boxes.items()):
        node = ids.setdefault(alone or f"box {number}", f"n{len(ids)}")
        style = f":::{look}" if look else ""
        lines.append(f'  {node}["{"<br/>".join(names)}"]{style}')
        text = "" if status == "same" else f'|"{status}"|'
        arrows.append((source, f"{ARROWS[kind]}{text} {node}"))
        if status in COLORS:
            styles.append(f"  linkStyle {number} stroke:{COLORS[status]},stroke-width:3px")
    lines += [f"  {ids[source]} {arrow}" for source, arrow in arrows]
    return "\n".join([*lines, *styles, *LOOKS, "```"])


def agent_report(agent: str, before: Graph, after: Graph, show: list[str]) -> str:
    """One agent on its own: now, before, and what differs."""
    out = [f"## `{label(agent)}`"]
    for part, title, graph in (("now", "Now", after), ("before", "Before", before)):
        if part in show:
            exists = agent in graph.names
            out += [f"### {title}", *([summary(graph, agent) + ".", agent_diagram(agent, graph, graph)] if exists else ["It doesn't exist."])]
    if "changes" in show:
        out.append("### Changes")
        same = before.drawn(agent) == after.drawn(agent)
        if not same:
            out.append(agent_diagram(agent, before, after))
        tables = [table for table in (moves(before, after, [agent]), sizes(before, after, [agent])) if table]
        out += tables or (["None in what it gets or how many words it starts with."] if same else [])
    return "\n\n".join(out)


def state(graph: Graph, other: Graph | None = None) -> str:
    """Every lead's diagram, then the other agents and the skills by package; with `other`, only what is connected differently there."""

    def facts(graph: Graph, item: str) -> tuple:
        return (graph.drawn(item), item in graph.leads, item in graph.hidden)

    def row(skill: str) -> str:
        cells = " | ".join(lists(graph, skill, kind) for kind in (LOADS, AVAILABLE, LAUNCHES))
        return f"| `{label(skill)}` | {'hidden' if skill in graph.hidden else 'yes'} | {cells} |"

    def folded(item: str, view: str) -> str:
        return fold(f"<code>{label(item)}</code>: {summary(graph, item)}", view)

    leads, packages = [], defaultdict(dict)
    for item in sorted(graph.names):
        if other and item in other.names and facts(other, item) == facts(graph, item):
            continue
        view = agent_diagram(item, graph, graph) if item.startswith("agents/") else row(item)
        if item in graph.leads:
            leads.append(folded(item, view))
        else:
            packages[graph.home[item]][item] = view
    rest = []
    for package, views in sorted(packages.items()):
        rest.append(f"#### {package}")
        rest += [folded(item, view) for item, view in views.items() if item.startswith("agents/")]
        if skills := [view for item, view in views.items() if item.startswith("skills/")]:
            head = "| Skill | In the `/` menu | Brings along | Names for when needed | Hands work to |\n|---|---|---|---|---|"
            rest.append(fold("Skills", "\n".join([head, *skills])))
    return "\n\n".join([*leads, *([fold("The other agents, and the skills", *rest)] if rest else [])])


def sizes(before: Graph, after: Graph, agents: list[str]) -> str:
    """What each agent reads before its first task, where this change moves it."""
    changes = []
    for agent in agents:
        if agent in after.words:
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


def moves(before: Graph, after: Graph, agents: list[str]) -> str:
    """What each agent ends up with that it didn't have, and the reverse, cascades included."""
    rows = []
    for agent in agents:
        if agent not in before.names or agent not in after.names:
            continue
        old, new = before.gets[agent], after.gets[agent]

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


def to_confirm(before: Graph, after: Graph, agents: list[str]) -> str:
    """Agents that can start agents only because of a skill, where that may not be meant."""
    lines = []
    for edge in sorted(edge for edge, via in after.edges.items() if via and edge.kind == LAUNCHES and edge.source in agents):
        agent = edge.source
        could = agent not in before.names or before.can_spawn(agent)
        if not after.can_spawn(agent) or (could and agent not in after.denied):
            continue
        why = [text for text, holds in (("couldn't start any before", not could), ("`agent: deny`", agent in after.denied)) if holds]
        path = " → ".join(f"`{label(item)}`" for item in [agent, *after.route(edge), edge.item])
        lines.append(f"- {path} ({', '.join(why)})" + ("" if edge in before.edges else " **new**"))
    if not lines:
        return ""
    return (
        "### Confirm: should these agents start agents?\n\n"
        "A skill each one loads lists `subagents`, so the Meridian CLI lets it start them, even when its tools say `agent: deny`. "
        "If that isn't meant, take the name out of the skill, stop loading the skill, or set "
        "`harness-overrides.meridian-cli.capabilities.spawn: false` on the agent.\n\n" + "\n".join(lines)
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


def changes(repo: Path, base: str, head: str, before: Graph, after: Graph) -> str:
    home = before.home | after.home
    pieces = changed_pieces(repo, base, head, before, after)
    if not pieces:
        return "### Changes\n\nNone: no agent, skill or model changed."

    def reach(item: str) -> list[Link]:
        return [
            link
            for link in links(item, before, after)
            if link.other.startswith("agents/") and not link.outgoing and link.status != "removed"
        ]

    drawn = []
    for item in sorted(pieces, key=lambda item: (-len({link.other for link in reach(item)}), item)):
        counts = [(USED_BY[kind], sum(link.kind == kind for link in reach(item))) for kind in KINDS]
        used = ", ".join(f"{text} {count}" for text, count in counts if count) or "no agent uses it"
        drawn.append(fold(f"<code>{label(item)}</code> ({pieces[item]}): {used}", section(item, pieces[item], before, after, home)))
    agents = agents_in(before, after)
    tables = [table for table in (moves(before, after, agents), menu(before, after), sizes(before, after, agents)) if table]
    intro = (
        "#### Which agents this change reaches\n\n"
        "Each changed piece, with how many agents use it; open one to see which. Arrows run from an agent or a skill to what it uses, "
        "thick when always loaded, dotted when needed, thin to launch. Round end: can run on it. *Via*: brought along by that skill. Green arrow: a new connection. Red: a removed one. "
        "This shows who receives the change, not how they will behave."
    )
    return "\n\n".join(["### Changes", *tables, intro, *drawn])


def comment(full: str, confirm: str, changed: str, run: str) -> str:
    """As much of the report as a GitHub comment holds, with a link to the rest."""
    moved = f"[See every connection now and before on the run page]({run}); they are too long for a comment."
    cut = f"### Changes\n\nToo many diagrams for a comment: [see them on the run page]({run})."
    # What needs confirming always stays.
    versions = [[full], [moved, confirm, changed], [moved, confirm, cut]]
    texts = ["\n\n".join(["<!-- prompt-graph -->", *filter(None, version)]) for version in versions]
    return next((text for text in texts if len(text) <= COMMENT_LIMIT), texts[-1]) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("package", type=Path)
    parser.add_argument("--base", default="origin/main")
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--packages", type=Path, help="folder of the other packages' checkouts")
    parser.add_argument("--show", nargs="+", choices=PARTS, default=PARTS, help="the parts of the report to print")
    parser.add_argument("--agent", nargs="+", default=[], metavar="NAME", help="draw only these agents, one by one; `all` for every agent")
    parser.add_argument("--comment", type=Path, help="also write the report here, shortened to fit a GitHub comment")
    parser.add_argument("--run", default="", help="link to the full report, for --comment")
    args = parser.parse_args()
    if args.comment and (args.agent or args.show != PARTS):
        parser.error("--comment takes the whole report, without --agent or --show")

    name = package_name(args.package, args.head)
    others = {}
    if args.packages:
        checkouts = [path for path in sorted(args.packages.iterdir()) if (path / "mars.toml").exists()]
        # By the name inside: a worktree's folder is named after its branch.
        others = {other: path for path in checkouts if (other := package_name(path, "HEAD")) != name}
        if not others:
            fail(f"{args.packages}: no other package is checked out there")
    before, after = load(args.package, name, args.base, args.head, others)
    known = agents_in(before, after)
    chosen = known if not args.agent or "all" in args.agent else [f"agents/{agent}" for agent in args.agent]
    if unknown := [label(agent) for agent in chosen if agent not in known]:
        fail(f"no agent is named {', '.join(unknown)}")
    confirm = to_confirm(before, after, chosen)
    if args.agent:
        print("\n\n".join(filter(None, [confirm, KEY, *(agent_report(agent, before, after, args.show) for agent in chosen)])))
        return
    report = {}
    if "now" in args.show:
        report["now"] = f"### Now\n\n{KEY}\n\n{state(after)}"
    if "before" in args.show:
        was = state(before, after)
        report["before"] = "### Before\n\n" + (
            f"Only what was connected differently.\n\n{was}" if was else "Every agent and skill that existed had the same connections."
        )
    if "changes" in args.show:
        report["changes"] = changes(args.package, args.base, args.head, before, after)
    full = "\n\n".join(filter(None, [confirm, *report.values()]))
    print(full)
    if args.comment:
        args.comment.write_text(comment(full, confirm, report["changes"], args.run))


if __name__ == "__main__":
    main()
