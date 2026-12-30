#!/usr/bin/env python3
"""Draw how the prompt packages' agents, skills and subagents connect, as Markdown with Mermaid diagrams.

    uv run --no-project --with pyyaml python prompt_graph.py PACKAGE [--base origin/main]
        [--head HEAD] [--packages DIR] [--agent NAME ...]
        [--comment FILE --run URL]

PACKAGE is a git checkout. DIR holds checkouts of the other packages, read at their HEAD,
because a skill here is often loaded by an agent there. The report draws every lead as the
change leaves it, with the agents it can launch, and folds what the change connects
differently below it; a table of every skill comes last. It is drawn as if every package were installed, so
what one package's mars.toml adds to another's agent counts too. The graph says who receives
a change, not how they will behave.

--agent draws the agents named instead, leads or not. An agent that a skill lets start agents,
when it couldn't before the change or its tools say `agent: deny`, is listed first for a
person to confirm.
"""

from __future__ import annotations

import argparse
import operator
import re
import subprocess
import sys
import tomllib
from collections import defaultdict
from copy import deepcopy
from graphlib import TopologicalSorter
from pathlib import Path
from typing import NamedTuple

import yaml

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
    "  classDef agent fill:#0969da,stroke:#0a3069,color:#fff,text-align:left",
    "  classDef menu fill:#dafbe1,stroke:#1a7f37,color:#000",
    "  classDef hidden fill:#eaeef2,stroke:#57606a,color:#000,stroke-dasharray:4",
)
KEY = (
    "Each diagram is an agent as it is now: a lead is purple, any other agent blue. Each thing it gets is drawn from what brings it, "
    "and the agents a lead can launch are listed with the skills they start with. "
    "Thick arrow: always loaded. Dotted: loaded when needed. Thin: an agent it can launch. Round end: a model it can run on, drawn only where that changed. Green box: a skill in the `/` menu, for people to start. "
    "Gray, dashed: a skill hidden from that menu. Things that arrive the same way share a box. "
    "Under *What changed*, a green arrow is new, a red one is gone, and *moved* means it still has it, through something else."
)
WIDE = '%%{init: {"flowchart": {"wrappingWidth": 700}}}%%'  # lines break only where `packed` breaks them
PER_LINE = 3  # names; diagrams are scaled to the width of a comment, so long lists cost height
KEEP = "..."  # in an overlay's list: what the layers below have

# An agent is one file; everything in a skill's folder belongs to it.
ITEM = re.compile(r"(?:(agents)/(?!README|AGENTS)([\w-]+)\.md$|(skills)/([\w-]+)/)")
PROMPT = re.compile(r"agents/[^/]+\.md$|skills/[^/]+/SKILL\.md$")
FRONTMATTER = re.compile(r"\A---\n(.*?)^---\s*$", re.S | re.M)
NAME = re.compile(r"[\w-]+")
MODEL_NAME = re.compile(r"[\w./:@-]+")  # an agent can list a full model ID too
ANY_TEXT = re.compile(r".*", re.S)
SPAWN_TOOL = {"agent", "subagent", "spawn_agent"}  # Mars reads all three as `agent`


class Edge(NamedTuple):
    """`source`, an agent or a skill, loads, launches or runs on `item` ("skills/x", "agents/y" or "models/z")."""

    source: str
    item: str
    kind: str


class Graph:
    """Every package's agents, skills and models. Call `settle` after the last `add_package`."""

    def __init__(self) -> None:
        self.home: dict[str, str] = {}
        self.names: dict[str, dict[str, list[str]]] = {}  # item -> kind -> what its own lists name
        self.edges: dict[Edge, str | None] = {}  # -> the loaded skill that brings it, None when listed directly
        self.gets: dict[str, dict[Edge, str | None]] = defaultdict(dict)  # the same, by the agent or skill that gets them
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

    def drawn(self, agent: str, with_team: bool) -> set[Edge]:
        """The arrows of an agent's diagram: each thing it gets, from what brings it, and the skills its agents start with."""
        own = {Edge(via or agent, edge.item, edge.kind) for edge, via in self.gets[agent].items()}
        team = [edge.item for edge in own if edge.kind == LAUNCHES] if with_team else []
        return own | {edge for member in team for edge in self.gets[member] if edge.kind == LOADS}


def compared(agent: str, before: Graph, after: Graph) -> tuple[set[Edge], set[Edge]]:
    """The agent's arrows before and after. Becoming a lead, or no longer being one, is not itself a difference in them."""
    lead = agent in (after if agent in after.names else before).leads
    return before.drawn(agent, lead), after.drawn(agent, lead)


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


def fold(title: str, *body: str, start_open: bool = False) -> str:
    return "\n\n".join([f"<details{' open' if start_open else ''}><summary>{title}</summary>", *body, "</details>"])


def packed(names: list[str]) -> str:
    return "<br/>".join(", ".join(names[start : start + PER_LINE]) for start in range(0, len(names), PER_LINE))


def agent_diagram(agent: str, before: Graph, after: Graph) -> str:
    """Everything one agent gets, each thing drawn from what brings it, with what differs in color.

    Things that arrive the same way and bring nothing themselves share a box, so a lead's forty
    don't make forty arrows. A lead's agents share one too, each on a line with the skills it starts
    with; one whose own skills changed has arrows to them.
    """
    old, new = compared(agent, before, after)
    hidden = after.hidden | (before.hidden - after.names.keys())
    shown = []
    for edge in sorted(old | new, key=lambda edge: (edge.source != agent, edge.source, KINDS.index(edge.kind), edge.item)):
        teammate = edge.source.startswith("agents/") and edge.source != agent
        kept = all(Edge(edge.source if teammate else agent, edge.item, edge.kind) in graph.edges for graph in (before, after))
        if edge in old and edge in new:
            status = "same"
        elif kept:  # it has it either way, through something else: one arrow, not a loss and a gain
            status = "" if edge not in new else "same" if teammate else "moved"
        else:
            status = "added" if edge in new else "removed"
        if status and (edge.kind != RUNS_ON or status != "same"):
            shown.append((edge, status, teammate))
    starts_with: dict[str, list[str]] = defaultdict(list)
    changed = {edge.source for edge, status, teammate in shown if teammate and status != "same"}
    for edge, _, teammate in shown:
        if teammate and edge.source not in changed:
            starts_with[edge.source].append(label(edge.item))
    shown = [(edge, status, teammate) for edge, status, teammate in shown if edge.source not in starts_with]
    bringers = {edge.source for edge, _, _ in shown}
    boxes: dict[tuple, list[str]] = defaultdict(list)
    for edge, status, teammate in shown:
        look = "agent" if edge.item.startswith("agents/") else "hidden" if edge.item in hidden else "menu" if edge.item.startswith("skills/") else ""
        alone = edge.item if edge.item in bringers and not teammate else ""
        text = label(edge.item)
        if look == "agent":
            text = f"<b>{text}</b>" + (f": {packed(starts_with[edge.item])}" if edge.item in starts_with else "")
        boxes[edge.source, edge.kind, status, look, alone].append(text)
    ids = {agent: "n0"}
    lines = ["```mermaid", WIDE, "flowchart LR", f'  n0["{label(agent)}"]:::{"lead" if agent in (after if agent in after.names else before).leads else "agent"}']
    arrows, styles = [], []
    for number, ((source, kind, status, look, alone), names) in enumerate(boxes.items()):
        node = ids.setdefault(alone or f"box {number}", f"n{len(ids)}")
        style = f":::{look}" if look else ""
        lines.append(f'  {node}["{"<br/>".join(names) if look == "agent" else packed(names)}"]{style}')
        text = "" if status == "same" else f'|"{status}"|'
        arrows.append((source, f"{ARROWS[kind]}{text} {node}"))
        if status in COLORS:
            styles.append(f"  linkStyle {number} stroke:{COLORS[status]},stroke-width:3px")
    lines += [f"  {ids[source]} {arrow}" for source, arrow in arrows]
    return "\n".join([*lines, *styles, *LOOKS, "```"])


def agent_view(agent: str, before: Graph, after: Graph, differences: bool = True) -> list[str]:
    """An agent as it is now and, folded, what this change connects differently."""
    if agent not in after.names:
        return ["This change removes it.", *([fold("What it had", agent_diagram(agent, before, before))] if differences else [])]
    now = [summary(after, agent) + ".", agent_diagram(agent, after, after)]
    if agent not in before.names:
        return ["New.", *now]
    moved = (agent in before.leads) != (agent in after.leads)
    if moved:
        now.insert(0, "Now a lead." if agent in after.leads else "No longer a lead.")
    old, new = compared(agent, before, after)
    if old == new:
        # Only the connections: the text of a skill it has may still differ.
        return now if moved else [*now, "What changed: nothing in this diagram."]
    return [*now, fold("What changed", agent_diagram(agent, before, after))] if differences else now


def skill_tables(graph: Graph) -> str:
    """Every skill, by package: whether people can start it, and what it brings an agent that loads it."""
    out = []
    for package in sorted(set(graph.home.values())):
        rows = [
            f"| `{label(skill)}` | {'hidden' if skill in graph.hidden else 'yes'} | "
            + " | ".join(lists(graph, skill, kind) for kind in (LOADS, AVAILABLE, LAUNCHES))
            + " |"
            for skill in sorted(graph.names)
            if skill.startswith("skills/") and graph.home[skill] == package
        ]
        if rows:
            head = "| Skill | In the `/` menu | Brings along | Names for when needed | Hands work to |\n|---|---|---|---|---|"
            out += [f"#### {package}", "\n".join([head, *rows])]
    return fold("Every skill", *out)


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


def users(pieces: dict[str, str], after: Graph, agents: list[str]) -> str:
    """Who receives each changed piece, cascades included."""
    rows = []
    for item, how in pieces.items():
        used = {kind: [agent for agent in agents if Edge(agent, item, kind) in after.edges] for kind in KINDS}
        reach = sum(map(len, used.values()))
        text = "<br>".join(f"{USED_BY[kind]} " + ", ".join(f"`{label(agent)}`" for agent in by) for kind, by in used.items() if by)
        rows.append((-reach, item, f"| `{label(item)}` | {how} | {text or 'no agent'} |"))
    if not rows:
        return ""
    return "#### Who uses each changed piece\n\n" + "\n".join(["| Piece | | Used by |", "|---|---|---|", *(row for _, _, row in sorted(rows))])


def report(before: Graph, after: Graph, pieces: dict[str, str], chosen: list[str], skills: bool = True, differences: bool = True, note: str = "") -> str:
    """Every lead as it is now, what changed folded below each; or only the `chosen` agents."""
    agents = chosen or agents_in(before, after)
    differ = [agent for agent in agents if operator.ne(*compared(agent, before, after))]
    shown = chosen or sorted(before.leads | after.leads, key=lambda agent: (agent not in differ, agent))
    if chosen:
        pieces = {item: how for item, how in pieces.items() if item in agents or any(edge.item == item for agent in agents for edge in after.gets[agent])}
    tables = [moves(before, after, agents), "" if chosen else menu(before, after), users(pieces, after, agents_in(after)), sizes(before, after, agents)]
    out = [
        to_confirm(before, after, agents),
        note,
        "Connected differently by this change: " + ", ".join(f"`{label(agent)}`" for agent in differ) + "."
        if differ
        else "This change connects no agent differently.",
        fold("What changed, in tables", *filter(None, tables)) if any(tables) else "",
        KEY,
    ]
    for agent in shown:
        out.append(fold(f"<b>{label(agent)}</b>", *agent_view(agent, before, after, differences), start_open=True))
    if skills and not chosen:
        out.append(skill_tables(after))
    return "\n\n".join(filter(None, out))


def comment(before: Graph, after: Graph, pieces: dict[str, str], run: str) -> str:
    """As much of the report as a GitHub comment holds, with a link to the rest."""
    for skills, differences, what in (
        (True, True, ""),
        (False, True, "The table of every skill is"),
        (False, False, "What changed in each diagram, and the table of every skill, are"),
    ):
        note = f"{what} [on the run page]({run}): the whole report is too long for a comment." if what else ""
        text = report(before, after, pieces, [], skills, differences, note)
        if len(text) <= COMMENT_LIMIT:
            return text
    link = f"The report is too long for a comment: [see it on the run page]({run})."
    return "\n\n".join(filter(None, [to_confirm(before, after, agents_in(before, after)), link]))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("package", type=Path)
    parser.add_argument("--base", default="origin/main")
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--packages", type=Path, help="folder of the other packages' checkouts")
    parser.add_argument("--agent", nargs="+", default=[], metavar="NAME", help="report only on these agents")
    parser.add_argument("--comment", type=Path, help="also write the report here, shortened to fit a GitHub comment")
    parser.add_argument("--run", default="", help="link to the full report, for --comment")
    args = parser.parse_args()
    if args.comment and args.agent:
        parser.error("--comment takes the whole report, without --agent")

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
    chosen = [f"agents/{agent}" for agent in args.agent]
    if unknown := [label(agent) for agent in chosen if agent not in known]:
        fail(f"no agent is named {', '.join(unknown)}")
    pieces = changed_pieces(args.package, args.base, args.head, before, after)
    print(report(before, after, pieces, chosen))
    if args.comment:
        args.comment.write_text(f"<!-- prompt-graph -->\n\n{comment(before, after, pieces, args.run)}\n")


if __name__ == "__main__":
    main()
