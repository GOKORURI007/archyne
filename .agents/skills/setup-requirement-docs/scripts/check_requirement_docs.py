"""Check PRD structure and Mermaid coverage without writing to the target repository."""

import argparse
import re
from collections import Counter
from pathlib import Path


def mermaid_blocks(text):
    """Return the complete fenced Mermaid diagrams in a Markdown page."""
    return re.findall(r"^```mermaid[ \t]*\n(.*?)^```[ \t]*$", text, re.M | re.S)


REQUIREMENT_ID = re.compile(r"F(?:0[1-9]|[1-9][0-9]+)(?:\.[1-9][0-9]*)?")


def requirement_rows(text):
    """Read the ID and feature name from each primary row of a requirement table."""
    in_table = False
    for line in text.splitlines():
        if not line.lstrip().startswith("|"):
            in_table = False
            continue
        cells = line.strip().strip("|").split("|")
        key = cells[0].strip()
        if key.strip("*` ").casefold() in {"编号", "需求编号", "id", "requirement id"}:
            in_table = True
        elif in_table and not re.fullmatch(r":?-+:?", key):
            yield key, cells[1].strip() if len(cells) > 1 else ""


def invalid_scope_marker(text):
    """Check displayed scope markers while ignoring link destinations and Mermaid style names."""
    visible = re.sub(r"\]\([^)\n]*\)|:::\w+|^\s*class(?:Def)? .*$", "", text, flags=re.M)
    markers = re.findall(
        r"(?:[（(·`*，]|(?<=\bopt )|(?<=\balt )|(?<=\belse ))[ \t]*((?i:fog))(?![a-zA-Z0-9_])"
        r"|(?<![a-zA-Z0-9_])((?i:fog))(?=[ \t]*(?:[）)，。`*\u3400-\u9fff]|$))",
        visible, re.M,
    )
    return any((left or right) != "FOG" for left, right in markers)


def is_tree(diagram):
    """Check one-root parentage and reachability for explicitly drawn tree edges."""
    plain = re.sub(r'\[[^\]\n]*\]', '', diagram)
    parents = {}
    children = {}
    for line in plain.splitlines():
        edge = re.fullmatch(r"\s*([\w-]+)\s*(?:-->|-\.->)\s*([\w-]+)(?:[:]{3}\w+)?\s*;?\s*", line)
        if not edge:
            continue
        parent, child = edge.groups()
        if child in parents:
            return False
        parents[child] = parent
        children.setdefault(parent, []).append(child)
    roots = children.keys() - parents.keys()
    if len(roots) != 1:
        return False
    pending = list(roots)
    visited = set()
    while pending:
        node = pending.pop()
        if node in visited:
            return False
        visited.add(node)
        pending.extend(children.get(node, []))
    declared = set(re.findall(r"([\w-]+)\[", diagram))
    return declared <= visited and visited == children.keys() | parents.keys()


def check(root):
    """Find missing pages, incorrect diagram roles and uncovered requirements."""
    base = root / "docs/requirements"
    errors = []

    def read(path):
        """Read a required page and report a missing file with its repository path."""
        if path.is_file():
            return path.read_text(encoding="utf-8-sig")
        errors.append(f"Missing {path.relative_to(root)}")
        return ""

    prd = read(base / "PRD.md")
    tree = read(base / "requirements-tree.md")
    lanes = read(base / "requirements-swimlanes.md")
    agents = read(root / "AGENTS.md")
    if not re.search(r"\]\((?:\./)?docs/requirements/PRD\.md(?:#[^)]*)?\)", agents):
        errors.append("AGENTS.md: link to docs/requirements/PRD.md")
    for page in ("requirements-tree.md", "requirements-swimlanes.md"):
        if not re.search(r"\]\((?:\./)?" + re.escape(page) + r"(?:#[^)]*)?\)", prd):
            errors.append(f"PRD.md: link to {page}")
    acceptance = re.search(
        r"^##[ \t]+[^\n]*(?:验收|acceptance)[^\n]*\n(?P<body>.*?)(?=^##[ \t]|\Z)",
        prd, re.I | re.M | re.S,
    )
    if not acceptance or not re.search(
        r"^\s*\|[^\n|]+\|[^\n]*(?:通过条件|验收条件|预期结果|pass (?:condition|criteria)|expected (?:result|outcome))[^\n]*\|"
        r"\s*\n[ \t]*\|[ \t:|\-]+\|[ \t]*\n[ \t]*\|[^\n|]+\|[^\n|]+\|",
        acceptance["body"], re.I | re.M,
    ):
        errors.append("PRD.md: add a separate acceptance section with a scenario and pass-condition table")
    rows = list(requirement_rows(prd))
    ids = [key for key, name in rows]
    deferred = {key for key, name in rows if name.endswith(("（FOG）", "(FOG)"))}
    for key, name in rows:
        if not REQUIREMENT_ID.fullmatch(key):
            errors.append(f"PRD.md: invalid requirement ID {key!r}; use F01 or F07.1")
        if "FOG" in name and key not in deferred:
            errors.append(f"PRD.md: mark a deferred feature at the end of its name: {key} Title (FOG)")
    for page, contents in (("PRD.md", prd), ("requirements-tree.md", tree), ("requirements-swimlanes.md", lanes)):
        if invalid_scope_marker(contents):
            errors.append(f"{page}: spell the scope marker FOG in uppercase")
    if not ids:
        errors.append("PRD.md: expected a numbered requirement table (first column: 编号 or ID)")
    for key, count in Counter(ids).items():
        if count > 1:
            errors.append(f"PRD.md: {key} has {count} primary rows")

    graphs = [b for b in mermaid_blocks(tree) if re.match(r"\s*flowchart\s+LR\b", b)]
    if len(graphs) != 1 or not is_tree(graphs[0]):
        errors.append("requirements-tree.md: expected one connected Mermaid flowchart LR")
    graph_text = "\n".join(graphs)
    nodes = re.findall(r'([\w-]+)\[\s*"?([^\]"\n]+)', graph_text)
    edges = re.sub(r'\[[^\]\n]*\]', '', graph_text)
    parents = set(re.findall(r"^\s*([\w-]+)\s*(?:-->|-\.->)", edges, re.M))
    dashed = set(re.findall(r"^\s*[\w-]+\s*-\.->\s*([\w-]+)", edges, re.M))
    for node, label in nodes:
        if "FOG" in label and (not label.rstrip().endswith(" · FOG") or node not in dashed):
            errors.append(f"requirements-tree.md: use a dashed edge and end the label with ' · FOG' for {node}")
    journeys = re.split(r"^##[ \t]+", lanes, flags=re.M)[1:]
    if not journeys:
        errors.append("requirements-swimlanes.md: add a section for each user journey")
    messages = []
    for journey in journeys:
        title = journey.splitlines()[0]
        diagrams = mermaid_blocks(journey)
        if not diagrams:
            errors.append(f"requirements-swimlanes.md: {title} needs a Mermaid sequenceDiagram")
        for diagram in diagrams:
            actors = re.findall(r"^\s*(?:actor|participant)\s+(\S+)", diagram, re.M)
            events = re.findall(r"^\s*[\w-]+\s*-{1,2}>>?[-+]?\s*[\w-]+\s*:\s*(.+)$", diagram, re.M)
            if not diagram.lstrip().startswith("sequenceDiagram") or len(set(actors)) < 2 or not events:
                errors.append(f"requirements-swimlanes.md: {title} needs participants and messages")
            messages.extend(events)
    acceptance_rows = [line for line in acceptance["body"].splitlines() if line.lstrip().startswith("|")] if acceptance else []
    for key in dict.fromkeys(ids):
        token = re.compile(r"(?<![A-Za-z0-9_.-])" + re.escape(key) + r"(?![A-Za-z0-9_.-])")
        leaves = [label for node, label in nodes if node not in parents and token.search(label)]
        hits = len(leaves)
        for label in leaves:
            if (key in deferred) != label.endswith(" · FOG"):
                errors.append(f"requirements-tree.md: whole-feature FOG status differs from PRD for {key}")
        if key in deferred and not any(token.search(msg) and "FOG" in msg for msg in messages):
            errors.append(f"requirements-swimlanes.md: mark the deferred message for {key} with FOG")
        if key in deferred and not any(token.search(row) and "FOG" in row for row in acceptance_rows):
            errors.append(f"PRD.md: identify {key} as FOG in the acceptance table")
        if hits != 1:
            errors.append(f"requirements-tree.md: {key} occurs in {hits} leaf labels, expected 1")
        if not any(token.search(message) for message in messages):
            errors.append(f"requirements-swimlanes.md: {key} missing from journey messages")
    return errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="target repository root")
    problems = check(parser.parse_args().root.resolve())
    print("\n".join(problems) if problems else "PASS: requirement document structure and ID coverage")
    raise SystemExit(bool(problems))
