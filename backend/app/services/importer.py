"""
Markdown import service.
Parses PROJECTS.md, NEXT-ACTIONS.md, AGENDAS.md, WAITING-FOR.md, SOMEDAY.md, INBOX.md
into structured data for preview and commit.
"""
import re
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Optional


# ─────────────────────────────────────────────────────────────────────────────
# Date parsing helpers
# ─────────────────────────────────────────────────────────────────────────────

_DATE_FORMATS = ["%Y-%m-%d", "%m/%d/%Y", "%-m/%-d/%Y", "%m/%d/%y"]


def _parse_date(s: str) -> Optional[date]:
    s = s.strip()
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            pass
    return None


# ─────────────────────────────────────────────────────────────────────────────
# Status mapping
# ─────────────────────────────────────────────────────────────────────────────

_STATUS_MAP = {
    "in progress": "in-progress",
    "active": "in-progress",
    "never ending": "in-progress",
    "not started": "planning",
    "paused": "paused",
    "blocked": "blocked",
    "completed": "completed",
    "abandoned": "abandoned",
    "planning": "planning",
}


def _map_status(raw: str) -> tuple[str, Optional[str]]:
    """Returns (mapped_status, warning_message_or_None)."""
    normalized = raw.strip().lower()
    mapped = _STATUS_MAP.get(normalized)
    if mapped:
        return mapped, None
    return "planning", f"Unknown status '{raw}' → mapped to 'planning'"


# ─────────────────────────────────────────────────────────────────────────────
# Result types
# ─────────────────────────────────────────────────────────────────────────────

@dataclass
class ParsedProject:
    id: str
    item_type: str = "project"
    objective: str = ""
    links: list[str] = field(default_factory=list)
    target_date: Optional[date] = None
    status: str = "planning"
    priority: int = 5
    raci_responsible: list[str] = field(default_factory=list)
    raci_consulted: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


@dataclass
class ParsedAction:
    description: str
    project_ids: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    delegates: list[str] = field(default_factory=list)
    deadline: Optional[date] = None
    status: str = "open"
    completed_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    warnings: list[str] = field(default_factory=list)


@dataclass
class ParsedWaitingFor:
    description: str
    who: list[str] = field(default_factory=list)
    project_ids: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    status: str = "open"
    created_at: Optional[datetime] = None
    warnings: list[str] = field(default_factory=list)


@dataclass
class ParsedSomeday:
    objective: str
    links: list[str] = field(default_factory=list)
    created_at: Optional[datetime] = None
    warnings: list[str] = field(default_factory=list)


@dataclass
class ParsedInbox:
    content: str
    created_at: Optional[datetime] = None
    warnings: list[str] = field(default_factory=list)


@dataclass
class ParsedAgendaItem:
    topic: str
    who: list[str] = field(default_factory=list)
    project_id: Optional[str] = None
    notes: Optional[str] = None
    date: Optional[date] = None
    created_at: Optional[datetime] = None
    warnings: list[str] = field(default_factory=list)


@dataclass
class ImportPreview:
    projects: list[ParsedProject] = field(default_factory=list)
    actions: list[ParsedAction] = field(default_factory=list)
    waiting_for: list[ParsedWaitingFor] = field(default_factory=list)
    someday: list[ParsedSomeday] = field(default_factory=list)
    inbox: list[ParsedInbox] = field(default_factory=list)
    agenda: list[ParsedAgendaItem] = field(default_factory=list)
    all_warnings: list[str] = field(default_factory=list)


# ─────────────────────────────────────────────────────────────────────────────
# Tag extraction helpers
# ─────────────────────────────────────────────────────────────────────────────

def _extract_tags(text: str) -> dict[str, str]:
    """Extract [KEY: VALUE] pairs from a string."""
    return {m.group(1).upper(): m.group(2).strip() for m in re.finditer(r'\[([A-Z\-]+):\s*([^\]]+)\]', text)}


def _strip_tags(text: str) -> str:
    """Remove all [KEY: VALUE] bracket annotations from text."""
    return re.sub(r'\s*\[[^\]]+\]', '', text).strip()


# ─────────────────────────────────────────────────────────────────────────────
# PROJECTS.md parser
# ─────────────────────────────────────────────────────────────────────────────

def parse_projects(content: str) -> list[ParsedProject]:
    results = []

    # Split into project blocks by ## [#pN] or ## [#wgN] headings
    blocks = re.split(r'\n(?=## \[)', content)

    for block in blocks:
        heading_match = re.match(r'^## \[((wg|p)\d+)\]\s+(.+)', block.strip())
        if not heading_match:
            continue

        raw_id = heading_match.group(1)
        title = heading_match.group(3).strip()
        item_type = "working_group" if raw_id.startswith("wg") else "project"

        parsed = ParsedProject(id=raw_id, item_type=item_type)
        parsed.objective = title  # default; overridden by **Goal:** if present

        lines = block.split("\n")[1:]  # skip heading line
        i = 0
        while i < len(lines):
            line = lines[i].strip()

            if m := re.match(r'\*\*Goal:\*\*\s*(.+)', line):
                parsed.objective = m.group(1).strip()

            elif m := re.match(r'\*\*Status:\*\*\s*(.+)', line):
                mapped, warning = _map_status(m.group(1))
                parsed.status = mapped
                if warning:
                    parsed.warnings.append(warning)

            elif m := re.match(r'\*\*Owner:\*\*\s*(.+)', line):
                parsed.raci_responsible = [n.strip() for n in m.group(1).split(",") if n.strip()]

            elif m := re.match(r'\*\*Consulted:\*\*\s*(.+)', line):
                parsed.raci_consulted = [n.strip() for n in m.group(1).split(",") if n.strip()]

            elif m := re.match(r'\*\*Target:\*\*\s*(.+)', line):
                d = _parse_date(m.group(1))
                if d:
                    parsed.target_date = d
                else:
                    parsed.warnings.append(f"Could not parse target date '{m.group(1)}'")

            elif re.match(r'\*\*Links?:\*\*\s*(.+)?', line):
                # Single-line link or multi-line bullet list
                single_m = re.match(r'\*\*Links?:\*\*\s*(.+)', line)
                if single_m and single_m.group(1).strip():
                    parsed.links.append(single_m.group(1).strip())
                else:
                    # consume following bullet lines
                    i += 1
                    while i < len(lines) and lines[i].strip().startswith("- "):
                        parsed.links.append(lines[i].strip()[2:].strip())
                        i += 1
                    continue

            i += 1

        results.append(parsed)

    return results


# ─────────────────────────────────────────────────────────────────────────────
# NEXT-ACTIONS.md parser
# ─────────────────────────────────────────────────────────────────────────────

def parse_actions(content: str) -> list[ParsedAction]:
    results = []

    for line in content.splitlines():
        line = line.strip()
        if not (line.startswith("- [ ]") or line.startswith("- [x]")):
            continue

        completed = line.startswith("- [x]")
        raw = line[5:].strip()  # strip checkbox

        tags = _extract_tags(raw)
        description = _strip_tags(raw).strip()

        action = ParsedAction(description=description)
        action.status = "completed" if completed else "open"

        if "PROJECT" in tags:
            action.project_ids = [p.strip() for p in tags["PROJECT"].split(",") if p.strip()]

        if "DUE" in tags:
            d = _parse_date(tags["DUE"])
            if d:
                action.deadline = d
            else:
                action.warnings.append(f"Could not parse due date '{tags['DUE']}'")

        if "DONE" in tags:
            d = _parse_date(tags["DONE"])
            if d:
                action.completed_at = datetime(d.year, d.month, d.day)
            action.status = "completed"

        if "ADDED" in tags:
            d = _parse_date(tags["ADDED"])
            if d:
                action.created_at = datetime(d.year, d.month, d.day)

        if "WITH" in tags:
            action.delegates = [n.strip() for n in tags["WITH"].split(",") if n.strip()]

        results.append(action)

    return results


# ─────────────────────────────────────────────────────────────────────────────
# AGENDAS.md parser — imports as Agenda items
# ─────────────────────────────────────────────────────────────────────────────

def parse_agendas(content: str) -> list[ParsedAgendaItem]:
    """
    Parses AGENDAS.md format:
      ## Person Name (or ## Person A, Person B & Person C)
      - [ ] Topic text [PROJECT: #p33] [DATE: 3/26/2026] [MEETING: ...] [LINK: ...] [ADDED: ...]

    Each bullet becomes a ParsedAgendaItem. Completed items (- [x]) are skipped.
    Supported tags:
      PROJECT  → project_id (first value if comma-separated)
      DATE     → date of conversation
      MEETING  → appended to notes
      LINK     → appended to notes
      ADDED    → created_at
    """
    results: list[ParsedAgendaItem] = []
    current_who: list[str] = []

    for line in content.splitlines():
        stripped = line.strip()

        # Section heading → who
        if stripped.startswith("## "):
            raw_heading = stripped[3:].strip()
            # Split on commas and ampersands
            parts = re.split(r'\s*[,&]\s*', raw_heading)
            current_who = [p.strip() for p in parts if p.strip()]
            continue

        # Only open checkboxes — skip completed items
        if not stripped.startswith("- [ ]"):
            continue
        if not current_who:
            continue

        raw = stripped[5:].strip()
        tags = _extract_tags(raw)
        topic = _strip_tags(raw).strip()
        if not topic:
            continue

        item = ParsedAgendaItem(topic=topic, who=list(current_who))

        if "PROJECT" in tags:
            # Take the first project ID if multiple are listed
            first = tags["PROJECT"].split(",")[0].strip()
            if first:
                item.project_id = first

        if "DATE" in tags:
            d = _parse_date(tags["DATE"])
            if d:
                item.date = d
            else:
                item.warnings.append(f"Could not parse date '{tags['DATE']}' for: {topic[:40]}")

        if "ADDED" in tags:
            d = _parse_date(tags["ADDED"])
            if d:
                item.created_at = datetime(d.year, d.month, d.day)

        # Collect extra context into notes
        extra: list[str] = []
        if "MEETING" in tags:
            extra.append(f"Meeting: {tags['MEETING']}")
        if "LINK" in tags:
            extra.append(f"Link: {tags['LINK']}")
        if extra:
            item.notes = "\n".join(extra)

        results.append(item)

    return results


# ─────────────────────────────────────────────────────────────────────────────
# WAITING-FOR.md parser
# ─────────────────────────────────────────────────────────────────────────────

def parse_waiting_for(content: str) -> list[ParsedWaitingFor]:
    results = []

    for line in content.splitlines():
        stripped = line.strip()
        if not (stripped.startswith("- [ ]") or stripped.startswith("- [x]")):
            continue

        resolved = stripped.startswith("- [x]")
        raw = stripped[5:].strip()

        tags = _extract_tags(raw)
        clean = _strip_tags(raw).strip()

        # Split on " — waiting on " or " - waiting on " to separate description from who
        who: list[str] = []
        split_patterns = [" — waiting on ", " - waiting on ", " — Waiting on ", " - Waiting on "]
        description = clean
        for pat in split_patterns:
            if pat in clean:
                parts = clean.split(pat, 1)
                description = parts[0].strip()
                who_raw = parts[1].strip()
                who = [w.strip() for w in re.split(r'[,&]', who_raw) if w.strip()]
                break

        wf = ParsedWaitingFor(
            description=description,
            who=who,
            status="received" if resolved else "open",
        )

        if "PROJECT" in tags:
            wf.project_ids = [p.strip() for p in tags["PROJECT"].split(",") if p.strip()]

        if "SINCE" in tags:
            d = _parse_date(tags["SINCE"])
            if d:
                wf.created_at = datetime(d.year, d.month, d.day)

        if "FOLLOW-UP" in tags:
            d = _parse_date(tags["FOLLOW-UP"])
            if d:
                wf.notes.append(f"Follow-up: {d.isoformat()}")

        results.append(wf)

    return results


# ─────────────────────────────────────────────────────────────────────────────
# SOMEDAY.md parser
# ─────────────────────────────────────────────────────────────────────────────

def parse_someday(content: str) -> list[ParsedSomeday]:
    results = []

    for line in content.splitlines():
        stripped = line.strip()
        if not (stripped.startswith("- [ ]") or stripped.startswith("- [x]")):
            continue

        raw = stripped[5:].strip()

        # Extract [DATE_ADDED] at start
        created_at = None
        date_match = re.match(r'^\[(\d{4}-\d{2}-\d{2})\]\s*', raw)
        if date_match:
            d = _parse_date(date_match.group(1))
            if d:
                created_at = datetime(d.year, d.month, d.day)
            raw = raw[date_match.end():]

        # Extract URLs
        urls = re.findall(r'https?://\S+', raw)
        objective = re.sub(r'https?://\S+', '', raw).strip()

        item = ParsedSomeday(
            objective=objective,
            links=urls,
            created_at=created_at,
        )
        results.append(item)

    return results


# ─────────────────────────────────────────────────────────────────────────────
# INBOX.md parser
# ─────────────────────────────────────────────────────────────────────────────

def parse_inbox(content: str) -> list[ParsedInbox]:
    results = []

    for line in content.splitlines():
        stripped = line.strip()
        if not (stripped.startswith("- [ ]") or stripped.startswith("- [x]")):
            continue

        raw = stripped[5:].strip()
        tags = _extract_tags(raw)
        content_text = _strip_tags(raw).strip()

        item = ParsedInbox(content=content_text)

        if "ADDED" in tags:
            d = _parse_date(tags["ADDED"])
            if d:
                item.created_at = datetime(d.year, d.month, d.day)

        results.append(item)

    return results


# ─────────────────────────────────────────────────────────────────────────────
# Top-level
# ─────────────────────────────────────────────────────────────────────────────

def parse_all(files: dict[str, str]) -> ImportPreview:
    """
    files: dict mapping file type key to raw markdown content.
    Keys: 'projects', 'actions', 'agendas', 'waiting_for', 'someday', 'inbox'
    """
    preview = ImportPreview()

    if "projects" in files:
        preview.projects = parse_projects(files["projects"])
        for p in preview.projects:
            preview.all_warnings.extend([f"[{p.id}] {w}" for w in p.warnings])

    actions: list[ParsedAction] = []
    if "actions" in files:
        actions.extend(parse_actions(files["actions"]))
    preview.actions = actions
    for a in actions:
        preview.all_warnings.extend([f"[action: {a.description[:40]}] {w}" for w in a.warnings])

    if "agendas" in files:
        preview.agenda = parse_agendas(files["agendas"])
        for ag in preview.agenda:
            preview.all_warnings.extend([f"[agenda: {ag.topic[:40]}] {w}" for w in ag.warnings])

    if "waiting_for" in files:
        preview.waiting_for = parse_waiting_for(files["waiting_for"])

    if "someday" in files:
        preview.someday = parse_someday(files["someday"])

    if "inbox" in files:
        preview.inbox = parse_inbox(files["inbox"])

    return preview
