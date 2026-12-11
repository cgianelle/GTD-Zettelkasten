# GTD + Zettelkasten Platform — Architecture

## Overview

A self-hosted personal productivity platform combining David Allen's Getting Things Done (GTD) methodology with the Zettelkasten note-linking system. The platform provides:

- A **web UI** for manual management (dashboard, forms, graph view)
- A **REST API** for programmatic access by an AI assistant (OpenClaw)
- A **graph view** showing zettelkasten-style linkages between all items
- **History retention** — all completions and archives are kept forever
- A **Personal / Work context split** across all entity types

---

## System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Docker Compose                        │
│                                                         │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────┐  │
│  │   Browser    │    │  AI Agent    │    │          │  │
│  │  (Web UI)    │    │ (OpenClaw)   │    │          │  │
│  └──────┬───────┘    └──────┬───────┘    │          │  │
│         │ HTTP              │ HTTP        │          │  │
│  ┌──────▼───────────────────▼────────┐   │          │  │
│  │         nginx (port 80)           │   │          │  │
│  │  /         → serve React SPA      │   │          │  │
│  │  /api/     → proxy to :8000       │   │          │  │
│  └──────────────────┬────────────────┘   │          │  │
│                     │                    │          │  │
│  ┌──────────────────▼────────────────┐   │          │  │
│  │       FastAPI backend (port 8000) │   │          │  │
│  │  X-API-Key auth on all routes     │   │          │  │
│  │  Alembic migrations on startup    │   │          │  │
│  └──────────────────┬────────────────┘   │          │  │
│                     │ asyncpg            │          │  │
│  ┌──────────────────▼────────────────┐   │          │  │
│  │       PostgreSQL 16               │   │          │  │
│  │  Persistent volume: postgres_data │   │          │  │
│  └───────────────────────────────────┘   │          │  │
└─────────────────────────────────────────────────────────┘
```

All three services are defined in `docker-compose.yml`. The backend waits for the database healthcheck before starting.

---

## Data Model

### ID System

Every entity has a unique, human-readable ID with a type prefix. IDs are generated sequentially using a `id_sequences` table with `SELECT FOR UPDATE` row locking to prevent duplicates under concurrent access.

| Prefix | Entity Type     | Example  |
|--------|-----------------|----------|
| `p`    | Project         | `p001`   |
| `wg`   | Working Group   | `wg001`  |
| `a`    | Next Action     | `a042`   |
| `w`    | Waiting For     | `w007`   |
| `n`    | Note            | `n015`   |
| `s`    | Someday         | `s003`   |
| `i`    | Inbox           | `i011`   |
| `ag`   | Agenda          | `ag001`  |
| `iss`  | Issue           | `iss001` |

IDs are zero-padded to 3 digits minimum and grow naturally beyond 999 (e.g. `p1000`). The `#` prefix used in earlier versions was dropped to avoid URL-encoding issues with integrations (e.g. OpenClaw).

### Entity Relationships

```
                         ┌──────────────┐
                         │   projects   │
                         │   p / wg     │
                         └──────┬───────┘
                                │ project_ids[] (TEXT array)
               ┌────────────────┼──────────────────┐
               │                │                  │
       ┌───────▼──────┐  ┌──────▼──────┐           │
       │ next_actions │  │ waiting_for │           │
       │      a       │  │      w      │           │
       └──────────────┘  └─────────────┘           │
                                                    │
       ┌────────────────────────────────────────────▼─┐
       │                    notes                      │
       │                      n                        │
       │  reference_ids[]  ──→  any entity ID          │
       │  linked_note_ids[] ──→ other note IDs         │
       └───────────────────────────────────────────────┘

       ┌──────────┐    ┌─────────┐    ┌──────────────────────────┐
       │  someday │    │  inbox  │    │          agenda           │
       │    s     │    │    i    │    │            ag             │
       └──────────┘    └─────────┘    │  project_id ──→ p / wg   │
                                      └──────────────────────────┘
```

**Key design decisions:**

- `project_ids` on `next_actions` and `waiting_for` is `TEXT[]` (not a single FK) because a single action can belong to multiple projects (e.g. a Jira ticket that spans three teams).
- `reference_ids` on notes is also `TEXT[]` with no FK constraint — a note can reference any entity type cross-table. This is the zettelkasten link mechanism. Integrity is enforced at the application layer.
- All entities carry a `context` column (`personal` | `work`) to enable per-context filtering across every view.

### Table Schemas

**`projects`**
```
id                VARCHAR(16) PK    -- p001, wg001
item_type         VARCHAR(16)       -- project | working_group
context           VARCHAR(16)       -- personal | work
objective         TEXT NOT NULL
links             TEXT[]            -- URLs or named references
target_date       DATE
status            VARCHAR(16)       -- planning|in-progress|blocked|paused|completed|abandoned
priority          SMALLINT          -- 1–10
raci_responsible  TEXT[]
raci_consulted    TEXT[]
created_at        TIMESTAMPTZ
archived_at       TIMESTAMPTZ       -- NULL = active
```

**`next_actions`**
```
id            VARCHAR(16) PK
project_ids   TEXT[]              -- can reference multiple projects
context       VARCHAR(16)
description   TEXT NOT NULL
notes         TEXT[]
linked_note_ids TEXT[]
delegates     TEXT[]
tags          TEXT[]              -- GIN indexed; free-form labels for filtering
deadline      DATE
status        VARCHAR(16)         -- open | completed | removed
created_at    TIMESTAMPTZ
completed_at  TIMESTAMPTZ
```

**`waiting_for`**
```
id          VARCHAR(16) PK
project_ids TEXT[]
context     VARCHAR(16)
who         TEXT[]              -- people being waited on
description TEXT NOT NULL
notes       TEXT[]
linked_note_ids TEXT[]
tags        TEXT[]              -- GIN indexed; free-form labels for filtering
status          VARCHAR(16)     -- open | received | removed
created_at      TIMESTAMPTZ
resolved_at     TIMESTAMPTZ
follow_up_date  DATE            -- optional; overrides the default 7-day staleness threshold
```

**`notes`**
```
id              VARCHAR(16) PK
context         VARCHAR(16)
reference_ids   TEXT[]          -- GIN indexed; any entity IDs
linked_note_ids TEXT[]          -- note-to-note zettelkasten links
date            DATE NOT NULL
details         TEXT NOT NULL
tags            TEXT[]          -- GIN indexed
created_at      TIMESTAMPTZ
```

**`someday`**
```
id         VARCHAR(16) PK
context    VARCHAR(16)
objective  TEXT NOT NULL
links      TEXT[]
status     VARCHAR(16)         -- active | promoted | removed
created_at TIMESTAMPTZ
```

**`inbox`**
```
id           VARCHAR(16) PK
context      VARCHAR(16)
content      TEXT NOT NULL
notes        TEXT[]
status       VARCHAR(16)        -- open | processed | removed
created_at   TIMESTAMPTZ
processed_at TIMESTAMPTZ
```

**`agenda`**
```
id              VARCHAR(16) PK
project_id      TEXT NOT NULL    -- references a project or working group ID
who             TEXT[] NOT NULL  -- people with whom this item is discussed
topic           TEXT NOT NULL
notes           TEXT             -- optional free-text notes
linked_note_ids   TEXT[]         -- optional note IDs (zettelkasten links)
linked_agenda_ids TEXT[]         -- optional links to other agenda items
date            DATE             -- optional date of the conversation
status          VARCHAR(16)      -- open | completed
completed_at    TIMESTAMPTZ      -- NULL = not yet discussed
created_at      TIMESTAMPTZ
```

**`id_sequences`**
```
prefix    VARCHAR(4) PK    -- p, wg, a, w, n, s, i, ag
last_val  INTEGER
```

### Soft Deletes

Nothing is ever hard-deleted except notes (which require ID confirmation in the UI). All other entities transition through status states:

| Entity       | Active status | Closed statuses           |
|--------------|---------------|---------------------------|
| Project      | planning, in-progress, blocked, paused | completed, abandoned (+ archived_at) |
| Next Action  | open          | completed, removed        |
| Waiting For  | open          | received, removed         |
| Someday      | active        | promoted, removed         |
| Inbox        | open          | processed, removed        |
| Agenda       | open          | completed (with completed_at) |

Agenda items are never deleted — they are marked as `completed` when discussed and can be reopened. Completed agendas are searchable via the global search. The UI defaults to showing `open` items with a tab to switch to `completed`.

Notes can be permanently deleted, but the UI requires the user to type the note's ID to confirm before the delete is sent to the backend.

The History page queries for all non-active statuses across entity types.

---

## Backend Architecture

```
backend/
├── Dockerfile
├── pyproject.toml               # dependencies
├── alembic.ini                  # migration config
├── alembic/
│   ├── env.py                   # async migration runner
│   └── versions/
│       └── 001_initial_schema.py
└── app/
    ├── main.py                  # FastAPI app, CORS, router registration
    ├── config.py                # pydantic-settings (reads .env)
    ├── database.py              # SQLAlchemy async engine + session factory
    ├── dependencies.py          # get_db(), verify_api_key()
    ├── models/                  # SQLAlchemy ORM models (project, next_action, waiting_for, note, someday, inbox, agenda)
    ├── schemas/                 # Pydantic request/response models
    ├── routers/                 # FastAPI APIRouter per entity
    └── services/
        ├── id_generator.py      # next_id(), sync_sequences()
        └── importer.py          # markdown file parsers
```

### Request Flow

```
HTTP Request
    → nginx (port 80)
    → FastAPI (port 8000)
    → get_current_active_user dependency  (decodes JWT, raises 401/403 if invalid)
    → router handler
    → get_db dependency                   (opens AsyncSession)
    → service / ORM query                 (filtered by owner_id = current_user.id)
    → PostgreSQL
    → Pydantic response model
    → JSON response
```

### Authentication

All API routes use **JWT Bearer token** authentication. Tokens are issued by `POST /api/v1/auth/login` and expire after `JWT_EXPIRE_HOURS` hours (default: 24). The `/api/v1/health` endpoint is intentionally unauthenticated.

The dependency chain:

- `get_current_user` — decodes and validates the JWT, loads the `User` from the database, raises 401 if invalid or expired
- `get_current_active_user` — extends the above; raises 403 `password_change_required` if the user has not yet changed their initial password
- `get_current_admin_user` — extends the above; raises 403 if `is_admin` is false

Three bootstrap users are seeded on first migration run, all with `must_change_password=True`:

| Username | Default password | Role |
|---|---|---|
| `admin` | `admin` | Admin (`is_admin=True`) |
| `chris_personal` | `admin` | Standard user |
| `chris_work` | `admin` | Standard user |

All data entities have an `owner_id FK → users.id`. Users can only see and modify their own data. Existing data is partitioned by context: personal-context entities belong to `chris_personal`, work-context entities to `chris_work`.

### API Routes

**Base URL:** `/api/v1`

| Resource     | Auth | Endpoints                                                          |
|--------------|------|--------------------------------------------------------------------|
| Auth         | —    | `POST /auth/login` · `GET /auth/me` · `POST /auth/change-password` · `GET /auth/favorites` · `PUT /auth/favorites` |
| Projects     | JWT  | `GET/POST /projects` · `GET/PATCH/DELETE /projects/{id}`           |
| Actions      | JWT  | `GET/POST /actions` · `GET/PATCH/DELETE /actions/{id}` · `POST /actions/{id}/complete` |
| Waiting For  | JWT  | `GET/POST /waiting-for` · `GET/PATCH/DELETE /waiting-for/{id}` · `POST /waiting-for/{id}/resolve` |
| Notes        | JWT  | `GET/POST /notes` · `GET/PATCH/DELETE /notes/{id}`                 |
| Someday      | JWT  | `GET/POST /someday` · `GET/PATCH/DELETE /someday/{id}` · `POST /someday/{id}/promote` |
| Inbox        | JWT  | `GET/POST /inbox` · `PATCH /inbox/{id}` · `POST /inbox/{id}/process` · `DELETE /inbox/{id}` |
| Agenda       | JWT  | `GET/POST /agenda` · `GET/PATCH /agenda/{id}` · `POST /agenda/{id}/complete` · `POST /agenda/{id}/reopen` |
| Graph        | JWT  | `GET /graph` · `GET /graph/node/{id}`                              |
| Summary      | JWT  | `GET /summary`                                                     |
| Search       | JWT  | `GET /search?q=&context=`                                          |
| Import       | JWT  | `POST /import/preview` · `POST /import/commit`                     |
| Admin        | JWT (admin) | `GET /admin/users` · `POST /admin/users` · `PATCH /admin/users/{id}` · `DELETE /admin/users/{id}` |
| Health       | —    | `GET /health`                                                      |

Common query parameters: `context` (personal|work|all), `status`, `include_archived`.

**Interactive API docs:** `http://localhost:8000/api/docs`

### ID Generation

```python
# services/id_generator.py
async def next_id(prefix: str, db: AsyncSession) -> str:
    result = await db.execute(
        select(IdSequence).where(IdSequence.prefix == prefix).with_for_update()
    )
    seq = result.scalar_one()
    seq.last_val += 1
    await db.flush()                    # writes within current transaction
    return f"{prefix}{str(seq.last_val).zfill(3)}"
```

The `SELECT FOR UPDATE` ensures that concurrent requests never generate the same ID. Because the ID is inserted in the same transaction as the entity, a rolled-back transaction does not advance the counter permanently (small gaps are acceptable).

### Import Service

`services/importer.py` contains one parser per file type. The import flow is:

1. `POST /import/preview` — parses uploaded files, returns counts + warnings, **no DB writes**
2. User reviews the preview in the UI
3. `POST /import/commit` — writes all parsed items, preserving original project IDs (e.g. `p3`, `p8`), then calls `sync_sequences()` to update the sequence counters to the highest imported ID value

**Status mapping from legacy format:**

| Legacy status | New status  |
|---------------|-------------|
| In Progress   | in-progress |
| Active        | in-progress |
| Never Ending  | in-progress |
| Not Started   | planning    |
| Paused        | paused      |
| Blocked       | blocked     |
| Completed     | completed   |
| *(missing)*   | planning    |

**AGENDAS.md handling:** Agenda items (grouped by person) are imported as Next Actions with the section person name as the delegate.

---

## Frontend Architecture

```
frontend/
├── Dockerfile                  # multi-stage: npm build → nginx serve
├── nginx.conf                  # proxy /api/ → backend:8000, SPA fallback
├── src/
│   ├── main.tsx                # ReactDOM.createRoot, providers
│   ├── App.tsx                 # BrowserRouter + all route definitions
│   ├── index.css               # Tailwind base + custom utility classes
│   ├── types/index.ts          # TypeScript interfaces (mirror Pydantic schemas)
│   ├── context/
│   │   └── ContextFilter.tsx   # React context for personal/work/all toggle
│   ├── api/                    # Axios functions per entity
│   │   └── client.ts           # Axios instance (base URL + X-API-Key header)
│   ├── hooks/                  # TanStack Query hooks per entity
│   ├── components/
│   │   ├── layout/             # AppShell, Sidebar, TopBar
│   │   ├── ui/                 # Badge, IDChip, Modal, TagInput
│   │   └── forms/              # One form component per entity type
│   └── pages/                  # One page component per route
```

### State Management

- **Server state:** TanStack Query (React Query v5) — all API data lives here. Mutations automatically invalidate the relevant query keys.
- **UI state:** React `useState` within each page/component (modals open/closed, filter selections, editing item).
- **Global filter:** `ContextFilterContext` — a single React context holding `activeContext` (personal|work|all). Every page reads this and passes it as a query parameter.

### Routing

| Path              | Component            |
|-------------------|----------------------|
| `/dashboard`      | DashboardPage        |
| `/inbox`          | InboxPage            |
| `/projects`       | ProjectsPage         |
| `/projects/:id`   | ProjectDetailPage    |
| `/actions`        | ActionsPage          |
| `/waiting-for`    | WaitingForPage       |
| `/agenda`         | AgendaPage           |
| `/notes`          | NotesPage            |
| `/someday`        | SomedayPage          |
| `/graph`          | GraphPage            |
| `/history`        | HistoryPage          |
| `/import`         | ImportPage           |

### Key Components

**`IDChip`** — renders any entity ID (e.g. `p001`) as a clickable chip. On click, routes to the correct detail page based on the ID prefix (e.g. `p` → `/projects/:id`). Also includes a clipboard copy button.

**`GraphPage`** — uses React Flow (`@xyflow/react`). The backend assembles nodes and edges; the frontend maps them to React Flow `Node[]` and `Edge[]` objects. Nodes are color-coded by entity type. Double-clicking a node navigates to its detail page. Edges show `belongs_to` (animated), `references`, and `linked_note` relationships.

**`TagInput`** — reusable multi-value input used for `links`, `delegates`, `who`, `tags`, `reference_ids`, `project_ids`, and `notes` fields throughout all forms.

### Authentication in the Frontend

The frontend uses JWT Bearer tokens. On login, the token is stored in `localStorage` and attached to every API request via the Axios instance in `api/client.ts`. On 401 responses, the user is redirected to the login page. Tokens expire per `JWT_EXPIRE_HOURS` — the UI will prompt re-login when the token lapses.

---

## Infrastructure

### Docker Compose Services

```yaml
services:
  postgres:   # postgres:16-alpine
  backend:    # python:3.12-slim, runs alembic + uvicorn
  frontend:   # nginx:1.27-alpine, serves built React app
```

**Startup order:** `postgres` (healthcheck) → `backend` (runs migrations then starts API) → `frontend`

**Persistent data:** `postgres_data` named volume — survives `docker compose down` and restarts. Only `docker compose down -v` will destroy the database.

### Environment Variables (`.env`)

| Variable          | Purpose                              |
|-------------------|--------------------------------------|
| `POSTGRES_DB`     | Database name                        |
| `POSTGRES_USER`   | Database user                        |
| `POSTGRES_PASSWORD` | Database password                  |
| `JWT_SECRET_KEY`  | Secret used to sign JWT tokens — generate with `openssl rand -hex 32` |
| `JWT_EXPIRE_HOURS` | Token lifetime in hours (default: 24) |
| `ENVIRONMENT`     | `development` enables debug logging  |

### Migrations

Alembic manages schema migrations. The backend container runs `alembic upgrade head` before starting the API server. On a fresh database this creates all tables and seeds the `id_sequences` table. On subsequent restarts it is a no-op if no new migrations exist.

To create a new migration after changing a model:
```bash
docker compose exec backend alembic revision --autogenerate -m "description"
```

---

## Operational Notes

### Starting / Stopping

```bash
# First time (copy and edit .env)
cp .env.example .env

# Start all services
docker compose up -d

# Rebuild after code changes
docker compose build && docker compose up -d

# View logs
docker compose logs -f backend

# Stop (preserves data)
docker compose down

# Stop and destroy data
docker compose down -v
```

### Accessing the System

| URL | Description |
|-----|-------------|
| `http://localhost` | Web UI |
| `http://localhost:8000/api/docs` | Interactive API docs (Swagger UI) |
| `http://localhost:8000/api/v1/health` | Health check |

### API Usage (for OpenClaw)

All requests require a JWT Bearer token. Obtain one by logging in first:

```bash
TOKEN=$(curl -s -X POST http://localhost/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"chris_work","password":"yourpassword"}' | jq -r .access_token)

# Create a project
curl -X POST http://localhost/api/v1/projects \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"objective":"New project","context":"work","status":"planning","priority":5}'

# List open actions (work context)
curl "http://localhost/api/v1/actions?context=work" \
  -H "Authorization: Bearer $TOKEN"

# Complete an action
curl -X POST http://localhost/api/v1/actions/a001/complete \
  -H "Authorization: Bearer $TOKEN"

# Search across everything
curl "http://localhost/api/v1/search?q=kubernetes&context=work" \
  -H "Authorization: Bearer $TOKEN"
```

IDs contain only alphanumeric characters and require no URL-encoding when used in path segments.

The full OpenAPI schema (suitable for giving to an AI agent) is available at:
`http://localhost:8000/api/openapi.json`

### Importing Existing Markdown Files

1. Navigate to `http://localhost/import`
2. Upload any combination of the six file types
3. Click **Parse & Preview** — inspect counts and any status-mapping warnings
4. Click **Commit Import** — items are written to the database

The import is **additive**: existing items are never modified or deleted. Duplicate project IDs are skipped with a warning. Original project IDs (e.g. `p3`, `p8`) are preserved exactly; sequence counters are updated to start above the highest imported value.
