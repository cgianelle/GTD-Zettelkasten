# GTD + Zettelkasten Platform — Architecture

## Overview

A self-hosted personal productivity platform combining David Allen's Getting Things Done (GTD) methodology with the Zettelkasten note-linking system. The platform provides:

- A **web UI** for manual management (dashboard, forms, graph view)
- A **REST API** for programmatic access by an AI assistant (OpenClaw)
- A **graph view** showing zettelkasten-style linkages between all items
- **History retention** — all completions and archives are kept forever
- **Multi-user isolation** — every row has an `owner_id`; users only ever see their own data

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
│  │  /api/     → proxy to backend:8000│   │          │  │
│  └──────────────────┬────────────────┘   │          │  │
│                     │                    │          │  │
│  ┌──────────────────▼────────────────┐   │          │  │
│  │  FastAPI backend (internal :8000) │   │          │  │
│  │  JWT auth on all routes           │   │          │  │
│  │  Alembic migrations in entrypoint │   │          │  │
│  └──────────────────┬────────────────┘   │          │  │
│                     │ asyncpg            │          │  │
│  ┌──────────────────▼────────────────┐   │          │  │
│  │       PostgreSQL 16               │   │          │  │
│  │  Persistent volume: postgres_data │   │          │  │
│  └───────────────────────────────────┘   │          │  │
└─────────────────────────────────────────────────────────┘
```

All three services are defined in `docker-compose.yml`. The backend waits for the database healthcheck; the frontend waits for the backend healthcheck (`/api/v1/health`, which reflects database connectivity). **The backend port is not published**: all traffic goes through nginx. `docker-compose.dev.yml` adds a loopback-only `127.0.0.1:8000` binding and `ENVIRONMENT=development` for local work.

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
- Every entity carries `owner_id` (FK to `users.id`). The earlier `context` (personal/work) column was dropped by migration 017.

### Table Schemas

**`projects`**
```
id                VARCHAR(16) PK    -- p001, wg001
item_type         VARCHAR(16)       -- project | working_group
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
objective  TEXT NOT NULL
links      TEXT[]
status     VARCHAR(16)         -- active | promoted | removed
created_at TIMESTAMPTZ
```

**`inbox`**
```
id           VARCHAR(16) PK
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
├── Dockerfile                   # non-root (uid 10001), hash-locked install, HEALTHCHECK
├── entrypoint.sh                # alembic upgrade head -> python -m app.bootstrap -> exec uvicorn
├── pyproject.toml               # dependencies, pytest/ruff/coverage config
├── requirements.lock            # hash-pinned runtime deps (uv pip compile --generate-hashes)
├── requirements-dev.lock        # hash-pinned runtime + dev deps
├── alembic/versions/            # 001 .. 017
├── tests/
│   ├── conftest.py              # real Postgres, migrations once per session, savepoint sessions
│   ├── unit/                    # config, auth, throttle, lifecycle, filters, importer, heatmap buckets
│   ├── api/                     # tenant-isolation matrix, auth, admin, import, PATCH, summary, ids, health
│   └── migrations/              # alembic drift check, data migrations on a scratch database
└── app/
    ├── main.py                  # app factory, CORS, router loop, error handlers, health
    ├── config.py                # pydantic-settings; fails fast on weak/placeholder secrets
    ├── database.py              # async engine, pool + statement/lock timeouts
    ├── dependencies.py          # DbSession, CurrentUser, AdminUser (JWT via PyJWT)
    ├── enums.py                 # StrEnum for item type and every status field
    ├── bootstrap.py             # CLI: `python -m app.bootstrap` (never creates users)
    ├── models/                  # ORM models; each declares its own indexes (alembic check is clean)
    ├── schemas/                 # Pydantic models; PatchSchema base rejects null for non-nullable fields
    ├── routers/                 # thin HTTP layer, one router per resource
    └── services/
        ├── crud.py              # get_owned_or_404, apply_patch, save
        ├── query_filters.py     # owned_by, with_array_member, with_status, escape_like
        ├── lifecycle.py         # set_status: stamps/clears completed_at / resolved_at / processed_at
        ├── id_generator.py      # Prefix, SEQUENCE_SOURCES, reserve_ids, next_id, sync_sequences
        ├── import_service.py    # commit_import split into per-entity steps
        ├── importer.py          # markdown parsers (pure)
        ├── graph_builder.py     # source table + pure build_graph
        ├── heatmap_buckets.py   # period table + pure bucketing
        ├── auth.py              # bcrypt (72-byte guard, constant-time miss), JWT issue/verify
        └── login_throttle.py    # in-memory per-username failure throttle
```

### Request Flow

```
HTTP Request
    → nginx (port 80)
    → FastAPI (port 8000)
    → CurrentUser dependency              (decodes JWT, raises 401/403 if invalid)
    → router handler
    → get_db dependency                   (opens AsyncSession)
    → get_owned_or_404 / owned_by(...)    (every query is scoped to owner_id = current_user.id)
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

Login is throttled: 5 failed attempts per username in 15 minutes returns `429` with `Retry-After` (in-memory, so per replica), and nginx adds a `limit_req` zone on `/api/v1/auth/login`. Passwords longer than 72 bytes are rejected at the schema layer (bcrypt silently truncates). Unknown usernames spend the same bcrypt time as known ones.

**Bootstrap.** The application never creates users at runtime and never re-seeds a deleted account. Migration 007 creates the initial `admin`/`chris_*` rows with `must_change_password=True`. `python -m app.bootstrap` (run by the entrypoint after migrations) is idempotent: if `ADMIN_INITIAL_PASSWORD` is set, it replaces the password of any never-logged-in account that still uses the well-known default `admin`. Accounts created through the admin API receive a random one-time `temporary_password`, returned once in the response, and must change it at first login.

**Secrets.** `JWT_SECRET_KEY` must be at least 32 characters and not a known placeholder unless `ENVIRONMENT=development`; the application refuses to start otherwise. `DATABASE_URL` has no default. Compose uses `${VAR:?}` so missing secrets fail at `docker compose up`.

**Admin safety.** The last active admin cannot be demoted, deactivated or deleted; deleting a user who owns data returns `409` (deactivate instead); deactivated users can be reactivated.

All data entities have an `owner_id FK → users.id`. Isolation is enforced in one place: `get_owned_or_404` returns 404 for a row that is missing *or owned by someone else*, so foreign IDs cannot be probed. The tenant-isolation test matrix (`tests/api/test_tenant_isolation.py`) exercises every entity and verb with two users.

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
| Issues       | JWT  | `GET/POST /issues` · `GET/PATCH/DELETE /issues/{id}`               |
| Graph        | JWT  | `GET /graph` · `GET /graph/node/{id}`                              |
| Heatmap      | JWT  | `GET /heatmap?period=`                                             |
| Summary      | JWT  | `GET /summary`                                                     |
| Search       | JWT  | `GET /search?q=` (LIKE wildcards escaped)                         |
| Import       | JWT  | `POST /import/preview` · `POST /import/commit`                     |
| Admin        | JWT (admin) | `GET/POST /admin/users` · `PATCH/DELETE /admin/users/{id}` · `POST /admin/users/{id}/reset-password` · `/deactivate` · `/reactivate` |
| Health       | —    | `GET /health` — 200 `{"status":"ok","db":"connected"}` or 503 `{"status":"unavailable"}`; never returns error text |

Common query parameters: `status`, `include_archived`, `tag`, `project_id`. PATCH uses `exclude_unset` semantics: an omitted field is untouched, an explicit `null` clears nullable fields (422 for non-nullable ones). Setting a status to a terminal value stamps `completed_at` / `resolved_at` / `processed_at`, and leaving it clears the stamp. Status and `item_type` fields are enums (invalid values are 422); there are no DB CHECK constraints yet.

**Interactive API docs:** served at `/api/docs` only when `ENVIRONMENT` is not `production` (use `docker-compose.dev.yml`, `http://127.0.0.1:8000/api/docs`).

### ID Generation

`services/id_generator.py` exposes `next_id(prefix, db)` and a batched `reserve_ids(prefix, count, db)`. Both take `SELECT ... FOR UPDATE` on the prefix row of `id_sequences`, so concurrent requests never get the same ID. `sync_sequences()` raises each counter to at least the highest existing ID matching `^prefix[0-9]+$` (the `ag` and `iss` prefixes are included). IDs are one **global** namespace across users (decision AD-1 below).

### Import Service

`services/importer.py` holds the pure markdown parsers; `services/import_service.py` writes the result (one function per entity type, all inside the request transaction):

1. `POST /import/preview` — parses uploaded files, returns counts + warnings, **no DB writes**. Uploads are capped at 5 MB (413) and must be text (NUL bytes give 400).
2. `POST /import/commit` — writes everything owned by the caller, then syncs the sequences in the same transaction.

**Project ID policy.** Project IDs from the file are kept when free. An ID the caller already owns is skipped with a warning (additive import). An ID owned by *another user* is never overwritten, and its existence is never revealed; the project is given a fresh ID instead, and every reference to it in the same import (actions, waiting-for, agenda, notes, someday) is rewritten. The response carries `project_id_map` (original to new) and the UI shows it.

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

**AGENDAS.md handling:** Agenda items (grouped by person) are imported as first-class Agenda rows (`ag` prefix) with the person as `who`.

---

## Frontend Architecture

```
frontend/
├── Dockerfile                  # multi-stage: npm build → nginx serve
├── nginx.conf                  # proxy /api/, SPA fallback, security headers, gzip, login rate limit
├── src/
│   ├── main.tsx                # ReactDOM.createRoot, providers
│   ├── App.tsx                 # BrowserRouter + all route definitions
│   ├── index.css               # Tailwind base + custom utility classes
│   ├── types/index.ts          # TypeScript interfaces (mirror Pydantic schemas)
│   ├── context/
│   │   └── AuthContext.tsx     # session state; 401 handling via setUnauthorizedHandler
│   ├── api/                    # Axios functions per entity
│   │   └── client.ts           # Axios instance (base URL + Bearer token); errors.ts: extractApiError
│   ├── hooks/                  # TanStack Query hooks per entity
│   ├── components/
│   │   ├── layout/             # AppShell, Sidebar, TopBar
│   │   ├── ui/                 # Modal (dialog a11y), FormField, TagFilterBar, Tabs, ListCard, ConfirmModal, ...
│   │   ├── project/            # ProjectHeader, ProjectMeta and one tab component per related entity
│   │   └── forms/              # One form component per entity type
│   └── pages/                  # One page component per route
```

### State Management

- **Server state:** TanStack Query (React Query v5) — all API data lives here. Mutations automatically invalidate the relevant query keys.
- **UI state:** React `useState` within each page/component (modals open/closed, filter selections, editing item).
- **Auth:** `AuthContext` owns the session. Logging out or a 401 on an authenticated call clears the token and the query cache. A 401 from `/auth/login` is *not* an expired session and is shown on the login form.
- **Tag filtering:** `useTagFilter` + `TagFilterBar` are shared by Actions, Waiting For, Notes and the project tabs.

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
| `/admin`          | AdminPage (admins)   |
| `/heatmap`        | HeatMapPage          |
| `/working-groups` | WorkingGroupsPage    |

### Key Components

**`IDChip`** — renders any entity ID (e.g. `p001`) as a clickable chip. On click, routes to the correct detail page based on the ID prefix (e.g. `p` → `/projects/:id`). Also includes a clipboard copy button.

**`GraphPage`** — uses React Flow (`@xyflow/react`). The backend assembles nodes and edges; the frontend maps them to React Flow `Node[]` and `Edge[]` objects. Nodes are color-coded by entity type. Double-clicking a node navigates to its detail page. Edges show `belongs_to` (animated), `references`, and `linked_note` relationships.

**`TagInput`** — reusable multi-value input used for `links`, `delegates`, `who`, `tags`, `reference_ids`, `project_ids`, and `notes` fields throughout all forms.

### Authentication in the Frontend

The frontend uses JWT Bearer tokens. On login, the token is stored in `localStorage` and attached to every API request via the Axios instance in `api/client.ts`. On a 401 from any call other than login, the session is ended and the user is sent to the login page. The token lives in `localStorage` (accepted risk, decision AD-4). Tokens expire per `JWT_EXPIRE_HOURS` — the UI will prompt re-login when the token lapses.

---

## Infrastructure

### Docker Compose Services

```yaml
services:
  postgres:   # postgres:16-alpine
  backend:    # python:3.12-slim, non-root, healthcheck; entrypoint runs alembic + bootstrap + uvicorn
  frontend:   # nginx:1.27-alpine, serves built React app
```

**Startup order:** `postgres` (healthy) → `backend` (migrations, bootstrap, API; healthy) → `frontend`. Migrations run in the backend entrypoint, which is only safe with a single backend replica (decision AD-3); several replicas need a separate migration job.

**Persistent data:** `postgres_data` named volume — survives `docker compose down` and restarts. Only `docker compose down -v` will destroy the database.

### Environment Variables (`.env`)

| Variable          | Purpose                              |
|-------------------|--------------------------------------|
| `POSTGRES_DB`     | Database name                        |
| `POSTGRES_USER`   | Database user                        |
| `POSTGRES_PASSWORD` | Database password                  |
| `JWT_SECRET_KEY`  | Secret used to sign JWT tokens — generate with `openssl rand -hex 32` |
| `JWT_EXPIRE_HOURS` | Token lifetime in hours (default: 24) |
| `ENVIRONMENT`     | `development` / `test` / `production` (default `production`) |
| `CORS_ORIGINS`    | Comma-separated allowed origins      |
| `ADMIN_INITIAL_PASSWORD` | Optional; replaces the default `admin` password on never-logged-in seeded accounts at startup |
| `WEB_CONCURRENCY` | uvicorn workers (default 2)          |
| `BCRYPT_ROUNDS`   | bcrypt cost (default 12; tests use 4) |

`POSTGRES_PASSWORD` and `JWT_SECRET_KEY` have no defaults and must be set. `.env.example` shows the shape; the real `.env` is never committed.

### Migrations

Alembic manages schema migrations. The backend container runs `alembic upgrade head` before starting the API server. On a fresh database this creates all tables and seeds the `id_sequences` table. Models declare their indexes, so `alembic revision --autogenerate` no longer proposes dropping them; `tests/migrations` runs `alembic check` to catch drift. On subsequent restarts it is a no-op if no new migrations exist.

To create a new migration after changing a model:
```bash
docker compose exec backend alembic revision --autogenerate -m "description"
```

---

## Operational Notes

### Starting / Stopping

```bash
# First time (copy and edit .env; set POSTGRES_PASSWORD and JWT_SECRET_KEY)
cp .env.example .env
sed -i "s/^JWT_SECRET_KEY=.*/JWT_SECRET_KEY=$(openssl rand -hex 32)/" .env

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
| `http://localhost/api/v1/health` | Health check (through nginx) |
| `http://127.0.0.1:8000/api/docs` | Swagger UI, only with `docker-compose.dev.yml` |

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
  -d '{"objective":"New project","status":"planning","priority":5}'

# List open actions
curl "http://localhost/api/v1/actions" \
  -H "Authorization: Bearer $TOKEN"

# Complete an action
curl -X POST http://localhost/api/v1/actions/a001/complete \
  -H "Authorization: Bearer $TOKEN"

# Search across everything
curl "http://localhost/api/v1/search?q=kubernetes" \
  -H "Authorization: Bearer $TOKEN"
```

IDs contain only alphanumeric characters and require no URL-encoding when used in path segments.

The full OpenAPI schema (suitable for giving to an AI agent) is available at:
`/api/openapi.json` (non-production only; use `docker-compose.dev.yml`)

### Importing Existing Markdown Files

1. Navigate to `http://localhost/import`
2. Upload any combination of the six file types
3. Click **Parse & Preview** — inspect counts and any status-mapping warnings
4. Click **Commit Import** — items are written to the database

The import is **additive**: existing items are never modified or deleted. Project IDs you already own are skipped with a warning; IDs held by another user are re-keyed (see *Import Service*). Free project IDs (e.g. `p3`, `p8`) are preserved; sequence counters are updated to start above the highest value.

---

## Testing and CI

- **Backend:** `cd backend && TEST_DATABASE_URL=postgresql+asyncpg://USER:PW@HOST:PORT/NAME_test pytest`. A real PostgreSQL is required (the schema uses ARRAY, GIN and `FOR UPDATE`); the suite refuses a database whose name does not end in `_test`. Migrations run once per session; each test runs in a savepoint-wrapped session with `get_db` overridden, and a `committed_api` fixture covers behavior that needs real commits.
- **Frontend:** `cd frontend && npm test` (Vitest, React Testing Library, MSW); `npm run typecheck`; `npm run build`.
- **CI:** `.github/workflows/ci.yml` runs both suites against a Postgres 16 service, ruff, the build, and image builds with a compose config check.
- Browser E2E tests are not part of this change set; the forms and key controls carry `data-testid` attributes (`{entity}-{field}`, `*-submit`, `*-cancel`, `*-row` with `data-id`) for them.

## Architecture Decisions

- **AD-1 Global ID namespace.** IDs (`p001`, `a042`, ...) are unique across all users because they are public API identifiers and primary keys. Import re-keys foreign-held IDs and reports the mapping instead of failing or overwriting. A per-user key would be a breaking schema change and is deferred.
- **AD-2 Isolation in one function.** `get_owned_or_404` plus `owned_by` are the only way routers load rows; the two-user matrix is the regression net.
- **AD-3 Migrations in the entrypoint.** Acceptable while the backend runs as one container; revisit before scaling out.
- **AD-4 JWT in localStorage.** Accepted for a self-hosted single-origin app; mitigated by security headers and short-lived tokens. No refresh/revocation (deactivation is checked on every request).
- **AD-5 Real PostgreSQL in tests.** No SQLite substitutes.
