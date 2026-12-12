# Architecture Review: GTD + Zettelkasten Platform

Scope: whole repo at `/home/container/Projects/codename_codename` (commit `8e367f3`, branch `main`, tree clean).
Method: read `ARCHITECTURE.md` first, then verified it against every backend router, model, service, migration (001-017), the Docker/nginx config and the frontend auth/routing layer. Read-only review. No application code, config or tests were changed. Nothing was executed (no docker daemon session, no DB), so items marked **[unverified at runtime]** are derived from reading code and library semantics and should be confirmed by the first tests written.

---

## 1. Executive summary

The system is a small, coherent three-tier app (nginx+React SPA, FastAPI async, PostgreSQL 16). The shape is sensible and boring in the good sense. The main risks are not structural. They are **absence of a safety net** and **a handful of security/operational defaults**.

Top findings:

1. **No tests of any kind and no CI** (ARCH-1). Backend, frontend and migrations are untested. A 17-step migration chain that rewrites primary keys (014) and drops columns (017) has never been exercised automatically.
2. **Owner isolation is correct in every entity router, with one exception.** `POST /import/commit` looks up *all users'* project IDs (`import_router.py:128`), which leaks cross-tenant ID existence and makes a second user's import silently skip projects whose IDs another user already owns (ARCH-2). The underlying cause is a design decision: primary keys and ID sequences are global, not per owner (ARCH-8).
3. **Isolation is enforced only by copy-pasted convention** (about 45 hand-written `if not obj or obj.owner_id != current_user.id` checks). It works today, but one forgotten line is a data leak. There is no helper, no DB-level backstop (ARCH-9).
4. **Secrets and credentials**: the JWT key has an in-code default and no fail-fast; the local `.env` key is 8 characters; compose passes an unset key as an empty string; bootstrap users `admin/chris_*` have password `admin` and are re-created at every startup by `main.py` (ARCH-3, ARCH-4). Backend port 8000 is published to the host, bypassing nginx, with Swagger enabled (ARCH-10).
5. **`/summary` runs 7 queries concurrently on a single `AsyncSession`** via `asyncio.gather` (`summary.py:39`), which SQLAlchemy documents as unsupported. This is likely intermittent or constant 500s on the dashboard **[unverified at runtime]** (ARCH-5).
6. **`ARCHITECTURE.md` has drifted materially**: it still documents `X-API-Key` auth, the `context` column and `ContextFilter` (removed in migration 017), omits issues/heatmap/admin sub-routes, and misdescribes agenda import (ARCH-14).
7. **Frontend is E2E-ready only with small changes**: no test hooks, form labels not associated with inputs, and a 401 interceptor that reloads the login page and wipes the "wrong password" message (ARCH-24, ARCH-25). A concrete Playwright plan is in section 6.

Verdict: sound enough to build on. Spend the first sprint on a test harness (tenant-isolation matrix first), fix the five security/correctness items above, then refresh the architecture doc.

---

## 2. Architecture vs. ARCHITECTURE.md

### 2.1 What matches

- Stack and topology: nginx (80) -> FastAPI (8000) -> Postgres 16, compose with postgres healthcheck gating backend (`docker-compose.yml:10-14,28-30`).
- JWT dependency chain `get_current_user -> get_current_active_user -> get_current_admin_user` (`dependencies.py:20-57`).
- ID generation via `id_sequences` + `SELECT ... FOR UPDATE` (`services/id_generator.py:7-22`).
- Soft-delete status model for actions, waiting-for, someday, inbox, agenda, projects.
- Router-level `dependencies=[Depends(get_current_active_user)]` on every router except `auth`, `admin` (uses admin dep) and `summary` (endpoint-level dep, equivalent).

### 2.2 Layering and where logic lives

Actual layering: `routers/*` (HTTP + validation + ORM queries + business rules) -> `models/*`. `services/` holds only `auth.py` (bcrypt/JWT), `id_generator.py` and `importer.py` (pure markdown parsing).

- Business rules live inline in handlers: state transitions and timestamps (`next_actions.py` complete sets `completed_at`; `issues.py:update_issue` recomputes `resolved_at`; `agenda.py` complete/reopen; `projects.py` archive sets `status="abandoned"`), ID prefix choice (`projects.py:43`), import orchestration (`import_router.py:~110-260`, about 150 lines of persistence logic in a router).
- There is no repository or service layer for entities. For this size that is acceptable (Rule of Three argues against a generic repository). But the **ownership lookup** is repeated roughly 45 times (9 entity routers x 4-6 handlers) and clearly meets the Rule of Three. That specific piece should be extracted (ARCH-9). Nothing else needs abstracting yet.
- Routers are coupled to the ORM and to `Depends(get_db)` sessions that commit inside handlers. There are no transaction boundaries beyond "one commit per handler". Fine today, but it blocks the test-isolation approach of wrapping a test in an outer transaction unless savepoint mode is used (see section 6).
- Cross-entity reads (`graph.py`, `search.py`, `summary.py`, `heatmap.py`) import every model directly. This is acceptable read-model coupling. Note `graph.py` and `search.py` omit `Issue`, so issues are invisible to graph and global search (ARCH-15).
- `main.py` mixes app wiring with user seeding (`main.py:30-48`) and an inline health check with a local import (`main.py:94-105`).
- Import with no explicit router registration list: `main.py:11-27` uses three import styles (module, `router as x`). Cosmetic.

### 2.3 Findings: architecture and drift

| ID | Sev | Location | Finding | Recommended fix |
|---|---|---|---|---|
| ARCH-9 | medium | all of `routers/{projects,next_actions,waiting_for,notes,someday,inbox,agenda,issues}.py` (e.g. `projects.py:58-60,71-73,87-89`, `notes.py:57-58`) | Owner isolation is a per-handler convention: `db.get(Model, id)` then compare `owner_id`. `db.get` is by PK only, so the safety depends on every future handler repeating the comparison. One omission is a cross-tenant leak, and there is no test to catch it. | Extract a single `get_owned_or_404(db, Model, id, user, label)` in `app/dependencies.py` (or `app/services/ownership.py`) and use it everywhere. Add the tenant-isolation test matrix (section 6) to lock it in. Optionally add Postgres RLS later if more tenants/consumers appear (not now). |
| ARCH-11 | medium | `routers/*` | Business rules and orchestration sit in route handlers, notably `import_router.py` (persistence of 6 entity types, sequence resync) and status transitions. Hard to unit-test without HTTP+DB. | Move import persistence to `services/import_service.py` taking `(db, owner_id, preview)`; keep routers thin. Leave simple CRUD in routers. Do not introduce a generic repository. |
| ARCH-12 | medium | `schemas/*.py`, `models/*.py` | `status` and `item_type` are free `str` in both schemas and DB (no Pydantic `Literal`/enum, no CHECK constraint, `VARCHAR(16)`). Any string is accepted, e.g. `PATCH /projects/p001 {"status":"banana"}`; `item_type` can be flipped to `working_group` without re-keying the ID (`projects.py:43` only decides the prefix on create), so a "p001" can be a working group. Frontend/graph/heatmap filters then silently exclude it. | Define `Literal[...]` types per entity in schemas (values already listed in ARCHITECTURE.md). Make `item_type` immutable (remove from `ProjectUpdate`) or re-key. Optionally add CHECK constraints in a new migration. |
| ARCH-13 | medium | `routers/*.py` update handlers (`projects.py:74`, `next_actions.py`, `waiting_for.py:76`, `someday.py:64`, `agenda.py:70`, `notes.py`, `issues.py`) | `PATCH` uses `model_dump(exclude_none=True)`, so a field can never be cleared to `NULL` (e.g. clear `target_date`, `deadline`, `follow_up_date`, `project_id`). Empty lists work, nullable scalars do not. | Use `exclude_unset=True` (distinguishes "omitted" from "null") and make sure non-nullable columns reject explicit null in the schema. |
| ARCH-14 | medium | `ARCHITECTURE.md` (multiple) | Documentation drift (see table 2.4). The doc is the stated source of truth and the AI agent integration (OpenClaw) is told to use it. | Refresh the doc after the fixes below; add a CI check that `openapi.json` is regenerated (the committed 62 KB `openapi.json` is itself unreferenced and probably stale). |
| ARCH-15 | low | `routers/graph.py:19-140`, `routers/search.py:20-82` | Issues (`iss*`) are not nodes in the graph and not searched, though they link to projects and notes. Graph loads all rows of every table unpaginated and builds the list in Python. | Add Issue to graph/search or document the omission. Add `limit` to graph or move to SQL-side filtering when row counts grow. |
| ARCH-16 | low | `models/agenda.py:14`, `ARCHITECTURE.md` agenda schema | `agenda.project_id` is nullable in code and migration 005; doc says `NOT NULL`. Issues are hard-deleted (`issues.py` delete) and users are hard-deleted (`admin.py:93-100`), contradicting "nothing is hard-deleted except notes". | Update the doc or decide which rule is intended. |

### 2.4 Doc drift detail (ARCH-14)

| ARCHITECTURE.md says | Reality |
|---|---|
| Diagram: "X-API-Key auth on all routes"; frontend `api/client.ts` "base URL + X-API-Key header" | JWT Bearer only (`dependencies.py`, `frontend/src/api/client.ts:15-21`). No `X-API-Key` anywhere. The doc contradicts itself (Authentication section says JWT). |
| "Personal / Work context split across all entity types"; `context` columns; `?context=` query param; `ContextFilter.tsx` | Dropped in migration `017_drop_context.py`. No `context` in models, routers or schemas; no `ContextFilter` in `frontend/src/context/` (only `AuthContext`, `ThemeContext`). `/search` takes only `q`. |
| Migrations tree shows only `001_initial_schema.py` | 17 migrations exist. |
| Routes list | Missing: `/issues` CRUD, `/heatmap`, `/admin/users/{id}` GET, `/admin/users/{id}/reset-password`, `/admin/users/{id}/deactivate` (delete exists). Doc lists `PATCH /admin/users/{id}` correctly. |
| Frontend routes | Missing `/working-groups`, `/actions/:id`, `/waiting-for/:id`, `/someday/:id`, `/agenda/person/:name`, `/search`, `/heatmap`, `/admin`, `/login`, `/change-password`. |
| `id_sequences` prefixes `p, wg, a, w, n, s, i, ag` | Also `iss` (migration 015). `sync_sequences` handles only `p,wg,a,w,n,s,i`. |
| "AGENDAS.md items are imported as Next Actions with the person as delegate" | Imported as `Agenda` rows (`import_router.py` agenda loop, `importer.py:271`). |
| Entities carry `context`; `projects` schema lists `context` | Schema also gained `name`, `related_ids` (002, 013) not in the doc. `users.favorites` undocumented. |
| `get_db()` and `verify_api_key()` in `dependencies.py` | No `verify_api_key`. |
| "Three bootstrap users seeded on first migration run" | Seeded by migration 008 **and** by `main.py:_seed_users` on every startup (see ARCH-4). |
| Tags GIN-indexed for `notes.reference_ids` | GIN indexes exist only on `next_actions.tags` and `waiting_for.tags` (migration 011). Notes have none. |

---

## 3. Data model and migrations

### 3.1 Schema summary

Nine entity tables plus `users` and `id_sequences`. `owner_id INTEGER NOT NULL FK users.id ON DELETE RESTRICT` on every entity table (migration 008, 015) with a single-column btree on `owner_id`. Cross-entity references are `TEXT`/`TEXT[]` with no FKs (a documented zettelkasten choice; integrity is application-level and not actually enforced anywhere).

### 3.2 ID strategy

- IDs are `prefix + zero-padded counter` from a **global** `id_sequences` row per prefix. PKs are the bare string, so the ID namespace is shared by all users.
- `next_id` locks the sequence row with `FOR UPDATE` and the lock is held until the request's transaction commits. For `POST` handlers that is short. For import (`import_router.py`, loops of `next_id` before one commit) it holds the lock for the entire import, serialising every other creator of that prefix across all users.
- The strip-hash migration (`014_strip_hash_from_ids.py`) rewrites PKs and every array/scalar reference column in place. Observations: (a) it is sound given there are no FKs on IDs; (b) it will fail on a PK collision if both `#p1` and `p1` ever existed; (c) it does not touch `id_sequences` (correct, counters are numeric); (d) downgrade is best-effort: `agenda` empty-string handling and `users.favorites` are restored heuristically; (e) there is no test or dry-run query to count affected rows; (f) data-rewriting migrations of this kind should be preceded by a `pg_dump` (document it).
- `sync_sequences` (`id_generator.py:25-52`) uses `MAX(CAST(REGEXP_REPLACE(id,'[^0-9]','','g') AS INTEGER))`. It does not cover `ag` and `iss`, and it runs globally across all owners. In import it runs **after** `db.commit()` in a separate transaction (`import_router.py:240-243`), so there is a window where imported IDs (`p3`, `p8`, ...) exist while the sequence is behind. A concurrent `POST /projects` in that window can raise an `IntegrityError` (unhandled -> 500) and a crash between the two leaves the sequence permanently behind.
- `zfill(3)` means `p999 -> p1000`; lexical sorting by ID is wrong past 999 (not used for ordering in code, but UI/agent consumers may sort).

### 3.3 Owner scoping audit (every router)

| Router | Scoping | Result |
|---|---|---|
| `projects.py` | list `where(owner_id)`; get/patch/delete compare owner; create sets owner | OK |
| `next_actions.py` | same pattern incl. `complete` | OK |
| `waiting_for.py` | same pattern incl. `resolve` | OK |
| `notes.py` | same pattern | OK |
| `someday.py` | same pattern incl. `promote` | OK |
| `inbox.py` | same pattern incl. `process` | OK |
| `agenda.py` | same pattern incl. `complete`/`reopen` | OK |
| `issues.py` | same pattern | OK |
| `graph.py` | every query via `base_q` with owner filter; edges pruned to own node set | OK |
| `search.py` | `base_q` owner filter; agenda query owner filtered | OK |
| `summary.py` | all counts filtered by `uid` | OK (but see ARCH-5) |
| `heatmap.py` | ORM project query + raw SQL, every UNION branch has `owner_id = :owner_id` | OK |
| `auth.py` | favorites on `current_user` only | OK |
| `admin.py` | router-level `get_current_admin_user`; operates on all users by design; never reads entity data | OK by design |
| **`import_router.py`** | **`select(Project.id)` with no owner filter (line 128)** | **FAIL, ARCH-2** |
| `import_router.py` `preview` | no DB access | OK |

No router has a missing owner check on entity read/write other than the import lookup. Cross-references (`project_ids`, `reference_ids`, `linked_*`, `issues.project_id`, `agenda.project_id`) are **not validated** at write time, so a user can store another tenant's ID string as a link. It is not disclosed back (graph/heatmap filter to own nodes), so this is an integrity issue, not a leak.

### 3.4 Findings: data and migrations

| ID | Sev | Location | Finding | Recommended fix |
|---|---|---|---|---|
| ARCH-2 | **high** | `routers/import_router.py:128` (also `:132-136`) | Security-relevant: `existing_projects = {r[0] for r in (await db.execute(select(Project.id))).all()}` has no `owner_id` filter. (1) Information disclosure: the response warnings `"Skipped duplicate project p3"` reveal which project IDs exist in *other* users' data. (2) Functional data loss: because PKs are global, user B importing `p3` is silently skipped if user A owns `p3`; the import reports success with warnings. | Immediate: scope the check to `owner_id` and, for IDs held by other users, re-key to a fresh `next_id` with a mapping so action/agenda project references are rewritten (the importer currently stores raw `project_ids`). Strategic: see ARCH-8. Add a test with two users importing the same fixture. |
| ARCH-8 | medium | `models/*.py` PKs, `id_sequences`, `id_generator.py` | Global, single-column PK and global counters. Consequences: cross-tenant ID collisions on import (ARCH-2); each user sees non-contiguous IDs that reveal other users' activity volume; every creator across tenants contends on one `FOR UPDATE` row per prefix; user delete can never reclaim IDs. | Decide explicitly. Options: (a) keep global IDs (simple, what OpenClaw expects; fix import by re-keying); (b) move to composite PK `(owner_id, id)` with per-owner sequences (`id_sequences` PK becomes `(owner_id,prefix)`). (a) is the cheaper and adequate choice for a self-hosted 3-user app; record it as an AD in the architecture doc. |
| ARCH-17 | medium | `import_router.py:240-243`, `id_generator.py:32-40` | Import commit and sequence resync are two transactions; `sync_sequences` omits `ag`/`iss`; holds sequence locks for the whole import. | Do both in one transaction (call `sync_sequences` before commit and `commit` once), add `ag`/`iss`, derive the table list from one registry. |
| ARCH-18 | medium | models vs migrations: `models/*.py` have no `Index`/`__table_args__`; migrations 001/003/008/011/015 create `idx_*`; `models/user.py:15` `index=True` vs migration 007 `idx_users_username` | Model metadata does not match the migrated schema. `alembic revision --autogenerate` (the documented workflow, ARCHITECTURE.md "Migrations") will propose dropping the `idx_*_owner_id`, GIN and status indexes and creating differently named user index. Easy to ship a destructive migration. | Declare the indexes in the models (including `postgresql_using="gin"`), keep names identical, and add a CI check: `alembic upgrade head && alembic check` must report no diff. |
| ARCH-19 | medium | `routers/next_actions.py` list, `waiting_for.py:17-38`, `notes.py:24-28`, `search.py` | Index strategy mismatch: filters use `literal(x) == any_(col)`, which **cannot use a GIN index** (GIN array ops need `@>`/`&&`). The GIN indexes on `tags` are therefore unused, and `reference_ids`/`project_ids` filters are seq scans. `ILIKE '%q%'` in search is also a scan (and `%`/`_` in `q` are not escaped). No composite index for the dominant `(owner_id, status)` filter. No pagination on any list endpoint. | Rewrite array filters as `col.contains([x])`; add `(owner_id,status)` composite indexes; escape LIKE wildcards; add `limit/offset` (default cap) to list endpoints and graph. At 3 users this is not urgent; do it with the model/migration index cleanup. |
| ARCH-20 | medium | `alembic/versions/017_drop_context.py:27-34`, `014` downgrade | `017` is destructive and its downgrade is lossy (re-adds `context` with default `personal`, original values are gone). `008` also encodes one-off business logic (partition by context, `admin` fallback) with a hard-coded bcrypt of `admin`. No migration tests; no documented backup step before upgrade. | Add migration tests (upgrade from empty; upgrade from a seeded 013-state fixture through 014/017). Document `pg_dump` before destructive revisions. Mark 014/017 downgrade as unsupported rather than pretending. |
| ARCH-21 | low | `alembic/env.py:20-22`, `alembic.ini:5` | `alembic.ini` holds a plaintext default URL (`gtduser:changeme`), overridden by `DATABASE_URL` env. The offline mode path uses the ini value. Harmless but a credential-looking default in VCS. | Remove the URL from `alembic.ini` and read only from env/settings (fail if absent). |
| ARCH-22 | low | `models/*`: `created_at` etc | Types are fine (`TIMESTAMPTZ`, arrays as `NOT NULL DEFAULT {}`). `projects.priority` has a range check in Pydantic only; `issues.priority` likewise. No DB CHECKs. | Optional CHECK constraints alongside ARCH-12. |

---

## 4. Auth and security

### 4.1 Assessment

Good: algorithm is pinned on decode (`services/auth.py:36`, `algorithms=[settings.jwt_algorithm]`), authority (`is_active`, `is_admin`, `must_change_password`) is re-read from the DB on every request (`dependencies.py:33-48`), so claims in the token are only UI hints and deactivation takes effect immediately; bcrypt for hashing; login does not distinguish unknown user from wrong password in message; `must_change_password` gating is implemented as a distinct 403 and the change-password endpoint is correctly outside that gate; admin router gated at router level (`admin.py:10-14`); `.env` is git-ignored and `.dockerignore`d.

### 4.2 Findings

| ID | Sev | Location | Finding | Recommended fix |
|---|---|---|---|---|
| ARCH-3 | **high** | `config.py:10`; `docker-compose.yml:32`; local `.env` | JWT secret handling. (a) `config.py` has a hard-coded default key with no production fail-fast. (b) Compose passes `JWT_SECRET_KEY: ${JWT_SECRET_KEY}`; when the variable is unset Compose substitutes an empty string, which *overrides* the default and yields an empty HMAC key [unverified at runtime]. (c) The local `.env` JWT key is 8 characters (brute-forceable offline from any captured token) and `POSTGRES_PASSWORD` is the example default `changeme`. (d) `.env` sets 168h token life, and tokens are not revocable (only `is_active`). Anyone who guesses the key can mint an `is_admin` token, but note the server re-reads `is_admin` from the DB, so a forged token must carry a real `sub` of an admin user; still sufficient for full takeover since `sub` ids are small integers. | Use `${JWT_SECRET_KEY:?set JWT_SECRET_KEY}` and `${POSTGRES_PASSWORD:?}` in compose. In `Settings`, remove the default and add a validator rejecting keys under 32 chars (or the known default) when `environment != "development"`. Rotate the local secret (`openssl rand -hex 32`). Consider shortening token life and adding a refresh/`token_version` claim if agents need long-lived access. |
| ARCH-4 | **high** | `main.py:30-48,51-54`; `admin.py:16,32,75`; `alembic/versions/008_add_owner_id.py:29-60` | Default credentials. Bootstrap users `admin`, `chris_personal`, `chris_work` get password `admin`. They are created in migration 008 **and** re-created by `_seed_users()` in every worker's lifespan if missing: deleting or renaming the `admin` user is undone at next restart with `admin/admin` (`must_change_password=True` limits but does not remove the window). With `--workers 2` both workers run the check-then-insert concurrently; on a fresh/missing user one worker hits the unique constraint and crashes at startup (not caught). Admin-created users and `reset-password` also use the fixed default `admin` (`admin.py:16`), a well-known credential until first login. | Remove runtime seeding from `main.py` (migration already seeds); if a bootstrap admin is needed, create it from `ADMIN_INITIAL_PASSWORD` env once, in an idempotent CLI/migration step with `ON CONFLICT DO NOTHING`. Generate random one-time passwords for admin-created and reset accounts and show them once in the admin response. Keep `must_change_password`. |
| ARCH-10 | medium | `docker-compose.yml:36-37`; `main.py:57-65`, `67-73`; `frontend/nginx.conf:6-14` | Exposure/CORS. Port `8000:8000` is published on all interfaces, so the API (and `/api/docs`, `/api/redoc`, `/api/openapi.json`) is reachable without nginx; nginx also proxies `/api/docs` on port 80. CORS allows `*` with `allow_credentials=True` in development and only `http://localhost` in production (any other hostname or port, including a Playwright/E2E port, is blocked for cross-origin calls; fine behind nginx same-origin). No TLS, no security headers (CSP, X-Content-Type-Options, X-Frame-Options), no rate limiting; nginx forwards no `X-Forwarded-Proto`. | Remove the `ports:` mapping on `backend` (or bind `127.0.0.1:8000:8000`) for production, use a compose override for dev. Disable docs when `environment=production` (`docs_url=None`) or protect them. Make CORS origins an env setting. Add the standard nginx headers and a TLS-terminating proxy note. |
| ARCH-23 | medium | `routers/auth.py:22-51`; `services/auth.py:14` | No brute-force protection on `/auth/login` (known usernames, known default password). `bcrypt.checkpw` on a password over 72 bytes raises `ValueError` with bcrypt 5.x (`pyproject.toml` allows `bcrypt>=4.0.0`) -> uncaught 500 on login/change-password [unverified at runtime]. Login also leaks account state: a deactivated user gets a distinct 403 *after* the password check (acceptable), while `verify_password` is skipped for unknown usernames (timing difference reveals valid usernames). | Add an nginx `limit_req` zone on `/api/v1/auth/login` plus a small in-app throttle. Cap password length in `LoginRequest`/`ChangePasswordRequest` (`max_length=72` bytes) or pre-hash. Run a dummy bcrypt compare for unknown users. |
| ARCH-26 | medium | `routers/admin.py:51-100`; `schemas/user.py:40-42` | Admin hazards. An admin can demote, deactivate or delete **themselves** (lock-out), and delete the last admin. `DELETE` on a user who owns data violates `ondelete=RESTRICT` and surfaces as an unhandled `IntegrityError` 500 (the UI offers "Permanently delete" with a `confirm()`). There is no reactivate endpoint (`UserUpdateRequest` has no `is_active`), so deactivation is irreversible via the API. Passwords of deactivated users can still be reset. | Reject self-demote/deactivate/delete and last-admin removal; convert `IntegrityError` to a 409 "user owns data"; add `is_active` to the update schema or a `/reactivate` endpoint. |
| ARCH-27 | medium | `pyproject.toml:9-20`; `services/auth.py:4` | Dependencies are floor-only (`>=`) with no lockfile, so image builds are not reproducible. `python-jose` is a low-activity library with published advisories (CVE-2024-33663 and CVE-2024-33664, from memory: verify against current advisories); PyJWT is the common maintained replacement for HS256-only use. No dev dependency group (pytest/ruff/mypy). | Pin with a lock (`uv pip compile` or pip-tools; or `uv.lock`). Evaluate replacing `python-jose` with `PyJWT`. Add `[project.optional-dependencies] dev`. Add Dependabot/Renovate. |
| ARCH-28 | low | `frontend/src/api/client.ts:5,16`; `context/AuthContext.tsx:61-76` | JWT stored in `localStorage` (readable by any XSS). Mitigations present: React escaping, `react-markdown` without `rehype-raw`, no `dangerouslySetInnerHTML` found. Token claims (`is_admin`) decoded client-side with no signature check are used only for route gating; server enforces. Risk is acceptable for this threat model but should be a recorded decision, as the long (168h) lifetime amplifies it. | Record in the architecture doc as an accepted trade-off. If hardening is wanted: httpOnly SameSite cookie + CSRF token, but that changes the OpenClaw (bearer) flow. |
| ARCH-29 | low | `routers/import_router.py:~96-100`; `nginx.conf:13` | Uploads are read fully into memory (`await f.read()`) with no size or file-count cap in the app; the 10 MB limit exists only in nginx, which is bypassed through the published port 8000. Parsers use simple anchored regexes (no obvious ReDoS). Content is decoded with `errors="replace"` so binary junk is imported as text. | Enforce a max size in the endpoint (`len(content)`), reject non-text. |
| ARCH-30 | low | `routers/import_router.py`, `routers/*` create handlers | Created entities store arbitrary strings in link arrays; no validation of ID format (`^[a-z]+\d+$`) or ownership. | Validate format in schemas; optionally verify ownership of referenced IDs on write. |
| ARCH-31 | low | `.claude/settings.local.json` | File is tracked in git although `.gitignore` lists it (committed before the ignore rule). Contains only allow-list entries now, but it is the wrong place for per-developer settings. | `git rm --cached .claude/settings.local.json`. |

---

## 5. Operational concerns

| ID | Sev | Location | Finding | Recommended fix |
|---|---|---|---|---|
| ARCH-5 | **high** | `routers/summary.py:34-47` (`asyncio.gather` at line 39) | `GET /summary` runs 7 `db.execute` calls concurrently on one `AsyncSession`/connection via `asyncio.gather`. SQLAlchemy documents that an `AsyncSession` must not be used by concurrent tasks; expect `InvalidRequestError`/asyncpg "another operation is in progress" intermittently or always [unverified at runtime, but high-confidence from library semantics]. This is the dashboard's data source. | Run the counts sequentially, or better a single query with `FILTER` aggregates / `UNION ALL`. Add an API test hitting `/summary` (it will fail first if the bug is real). |
| ARCH-32 | medium | `backend/Dockerfile:14-15` | Migrations run in the container's `CMD` (`alembic upgrade head && uvicorn ... --workers 2`). This is safe for a single container because Alembic runs once, before uvicorn forks the workers, so the "2 workers racing the migration" concern does not apply today. It becomes unsafe as soon as the backend is scaled (`docker compose up --scale backend=2`, or a second replica anywhere): two Alembic processes race on `alembic_version` and DDL. A failed migration also leaves a crash-looping container (`restart: unless-stopped`) with no clear signal. The worker-level race that *does* exist is the user seeding (ARCH-4). | Short term: document "single backend replica". Better: a dedicated one-shot `migrate` service (`command: alembic upgrade head`, `depends_on` postgres healthy) and `backend` `depends_on: migrate: condition: service_completed_successfully`. Alternative: take `pg_advisory_lock` in `env.py` around `run_migrations`. |
| ARCH-33 | medium | `backend/Dockerfile` | Container hygiene: runs as root; shell-form `CMD` means `sh` is PID 1 and may not forward SIGTERM to uvicorn (slow, ungraceful stops); no `HEALTHCHECK`; no `.dockerignore` exclusion of `tests/` (none exist yet); base image unpinned minor (`python:3.12-slim`); `pip install .` of unpinned deps; no multi-stage/`--no-cache` consideration beyond `--no-cache-dir`. `uvicorn --workers 2` is hard-coded and ignores container CPU limits. | `USER app`; move startup into `entrypoint.sh` with `exec uvicorn ...`; add `HEALTHCHECK` hitting `/api/v1/health`; pin image digests; make workers an env var. |
| ARCH-34 | medium | `main.py:94-105`; `docker-compose.yml` | `/api/v1/health` always returns HTTP 200 even when the DB is down, and echoes the raw exception text (`f"error: {e}"`, may leak connection string fragments). Compose has no healthcheck for `backend`, and `frontend` `depends_on: backend` without a condition. This also blocks `docker compose up --wait` (needed for E2E). | Return 503 on DB failure, log (not return) the exception. Add `healthcheck` to `backend` and `depends_on: condition: service_healthy` for `frontend`. Optionally add `/health/live` vs `/health/ready`. |
| ARCH-35 | medium | whole backend | No logging configuration (no `logging` import anywhere), no request/correlation IDs, no global exception handlers. `IntegrityError` (stale sequence, FK RESTRICT, duplicate username race) and `ValueError` (bcrypt) become bare 500s. `echo=settings.debug` prints SQL only in development. No DB connection pool tuning or statement/lock timeouts (the held `FOR UPDATE` lock in import could stall all creates). | Add `logging.config.dictConfig` (JSON or plain, level from env), an exception handler mapping `IntegrityError` to 409, and a request-ID middleware. Set `pool_size`/`pool_timeout` and Postgres `lock_timeout`/`statement_timeout` for the app role. |
| ARCH-36 | low | `frontend/Dockerfile`, `nginx.conf` | Image is fine (multi-stage, `npm ci`, lockfile present). Gaps: nginx runs as root, no gzip, no security headers, `index.html` has no explicit `no-cache` (hashed assets with 1-year immutable are correct), `proxy_set_header X-Forwarded-Proto` missing, `/api/docs` proxied. `VITE_API_BASE_URL` is baked at build time (fine, defaults to `/api/v1`). | Add headers/gzip; `location = /index.html { add_header Cache-Control "no-cache"; }`. |
| ARCH-37 | low | `docker-compose.yml:1-47` | Only the DB has a healthcheck; no `restart` policy differences, no resource limits, no log rotation, no dev/prod split. A `docker-compose.override.yml` is git-ignored but none is provided as an example. | Provide `docker-compose.dev.yml` (ports, reload, `ENVIRONMENT=development`) and `docker-compose.e2e.yml` (section 6). |
| ARCH-38 | low | repo root | `openapi.json` (62 KB) and `gtd_obsidian.txt` committed at root and not referenced. `frontend/dist/` exists locally (ignored). | Generate `openapi.json` in CI or delete; move `gtd_obsidian.txt` into `docs/`. |

Config handling: `config.py` uses `pydantic-settings` correctly, but defaults make misconfiguration silent (ARCH-3). `.env.example` is accurate. `ENVIRONMENT` is a free string with only one meaningful value (`development`); anything else (including a typo like `develop`) means production semantics.

---

## 6. Testing infrastructure and strategy

### 6.1 Current state (inventory)

| Area | Finding |
|---|---|
| Backend tests | **None.** No `tests/` directory, no `pytest`/`httpx` in `pyproject.toml`, no `conftest.py`, no pytest config. |
| Frontend tests | **None.** `package.json` scripts: `dev`, `build` (`tsc && vite build`), `preview`. No Vitest/Jest/RTL/MSW/Playwright, no ESLint/Prettier. `tsc` strict mode is the only static check. |
| E2E | None. |
| CI | **None.** No `.github/`, no other CI config. |
| Static analysis | No ruff/mypy/black on the backend; no lint on the frontend. |
| Coverage | 0%. |
| Fixtures/seed data | None. The only data helper is the importer's markdown parsing; `gtd_obsidian.txt` is notes, not a fixture. |

### 6.2 Testability assessment

Good:
- Routers use `Depends(get_db)` and `Depends(get_current_active_user)`, so both can be overridden with `app.dependency_overrides`.
- `services/importer.py` (501 lines) is pure string -> dataclass parsing: trivially unit-testable.
- `heatmap.py` bucket helpers (`_compute_buckets`, `_floor_to_monday`, `_subtract_months`) are pure.
- Stateless JWT, no external services, one DB.
- Owner scoping is uniform, so a single parametrised isolation test covers all entity routers.

Obstacles:
- `app/database.py` builds the engine at import time from `settings`, and `main.py:_seed_users` and `/health` use `AsyncSessionLocal` directly (not the injected `get_db`). Tests must set `DATABASE_URL` before importing `app`, and those two paths bypass `dependency_overrides`.
- Handlers call `db.commit()` themselves, so the common "wrap the test in one outer transaction and roll back" fixture only works with `join_transaction_mode="create_savepoint"` on the session (SQLAlchemy 2.x).
- Postgres-specific SQL (`ARRAY`, `any_`, `unnest`, `REGEXP_REPLACE`, `FOR UPDATE`, `ILIKE`) means **SQLite cannot be used**; tests need real Postgres 16 (compose service or Testcontainers).
- Seeded users have `must_change_password=True`; a fixture must clear it.
- Business logic in routers (ARCH-11) forces HTTP-level tests rather than fast unit tests for state transitions.
- Frontend: forms use `<label>` without `htmlFor`/`id` (e.g. `ActionForm.tsx:46`, `InboxForm.tsx:18`); no `data-testid` anywhere (0 hits), so only role/text selectors are available (see 6.5).

### 6.3 Recommended strategy (test pyramid sized for this app)

**Layer 1: Backend unit tests (pytest, no DB, seconds)**
- `services/importer.py`: golden-file tests per parser (projects, actions, agendas, waiting-for, someday, inbox), status mapping table from ARCHITECTURE.md, malformed input, `[#p33]` with and without hash.
- `heatmap` bucket helpers (week/month boundaries, year rollover).
- `services/auth.py`: hash/verify, token round-trip, expiry, wrong key, `alg=none` rejection, bcrypt 72-byte case.

**Layer 2: Backend API integration tests (pytest + pytest-asyncio + httpx `ASGITransport` + real Postgres), the main investment**
- Stack: `pytest`, `pytest-asyncio` (`asyncio_mode = "auto"`), `httpx`, `pytest-cov`, `asgi-lifespan` (or skip lifespan), `testcontainers[postgres]` *or* a `postgres-test` compose service on a tmpfs volume.
- Location: `backend/tests/{unit,api,migrations}/`, `backend/tests/conftest.py`, config under `[tool.pytest.ini_options]` in `backend/pyproject.toml`.
- Fixtures (session scope): create DB, run `alembic upgrade head` once (this also validates the whole 001-017 chain); function scope: AsyncSession bound to a connection with an outer transaction and `join_transaction_mode="create_savepoint"`, `app.dependency_overrides[get_db]`; `make_user(username, is_admin=False)` that inserts a user with `must_change_password=False`; `auth_headers(user)` that signs a token via `create_access_token`; `client_a`, `client_b` for two tenants.
- Must-have tests, in priority order:
  1. **Tenant-isolation matrix** (parametrised over every entity router and verb): A creates; B gets 404 on GET/PATCH/DELETE/state transitions; B's list/search/graph/summary/heatmap exclude A's rows; this guards ARCH-9 and would have caught ARCH-2 via an import case (two users importing the same fixture).
  2. Auth: no token 401, forged/expired token 401, inactive user 401, `must_change_password` 403 on all entity routes but not on `/auth/change-password`, non-admin 403 on `/admin/*`, admin self-lockout rules once ARCH-26 is fixed.
  3. `/summary` smoke (exposes ARCH-5).
  4. ID generation: `asyncio.gather` 50 creates -> all IDs unique; ID format; import then create does not collide (ARCH-17).
  5. Per-entity lifecycle (create -> patch -> complete/resolve/promote/process -> list filters), PATCH clear-to-null once ARCH-13 is fixed, invalid status rejected once ARCH-12 is fixed.
  6. **Migration tests** (`tests/migrations`): empty -> head; build a 013-state fixture with `#`-prefixed IDs and array references, upgrade to 014, assert IDs and arrays are stripped; 016 -> 017 column drop; `alembic check` shows no model/migration drift (ARCH-18).
- Target: 80%+ line coverage on `app/routers` and `app/services`; enforce with `--cov-fail-under` once reached.

**Layer 3: Frontend unit/component (Vitest + React Testing Library + MSW), small and targeted**
- Add `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, `msw`, ESLint + `typescript-eslint`, and scripts `test`, `lint`, `typecheck` (`tsc --noEmit`).
- Test: `AuthContext` (token decode, expiry, logout), the 401 interceptor behaviour (ARCH-24), `RequireAuth/RequireAdmin` route guards, `IDChip` prefix -> route mapping, `TagInput`, form validation in `ActionForm`/`ProjectForm`.
- Keep it small: most UI behaviour is better covered by E2E.

**Layer 4: E2E (Playwright), against the real docker compose stack** (details in 6.4).

**CI (GitHub Actions, none exists)**: jobs `backend` (ruff, pytest with a `postgres:16-alpine` service, `alembic check`), `frontend` (`npm ci`, lint, `tsc --noEmit`, vitest, `npm run build`), `e2e` (compose up, Playwright, upload report/trace artifacts), `images` (docker build both, optionally Trivy). Gate merges on all four.

### 6.4 Playwright E2E: concrete plan

**Placement.** Create a top-level `e2e/` package (own `package.json`, `playwright.config.ts`, `tsconfig.json`), not inside `frontend/`. Reasons: it tests the composed system rather than the SPA in isolation; it keeps Playwright and its browsers out of the frontend Docker build context; it can start/stop compose. Layout:

```
e2e/
  package.json                 # @playwright/test only
  playwright.config.ts
  global-setup.ts              # per-run bootstrap (admin password, base users)
  fixtures/
    auth.ts                    # extended `test` with per-worker user + storageState
    api.ts                     # typed helpers: createProject(), createAction(), ...
    import/                    # PROJECTS.md, NEXT-ACTIONS.md, ... minimal import fixtures
  tests/
    auth.spec.ts               # login, forced password change, logout, bad password
    inbox-to-action.spec.ts    # capture -> process -> action -> complete
    projects.spec.ts           # create, detail, archive, links
    notes-graph.spec.ts        # note with references; graph shows nodes/edges
    import.spec.ts             # preview + commit
    admin.spec.ts              # admin creates/resets/deactivates a user
    isolation.spec.ts          # user A's IDs return 404 for user B (UI + API)
  .auth/                       # generated storageState files (git-ignored)
docker-compose.e2e.yml         # at repo root, override file
```

**Running against docker compose.** Add `docker-compose.e2e.yml` (override) and run it with a dedicated project name so it never touches dev data:

```
docker compose -p gtdzk-e2e -f docker-compose.yml -f docker-compose.e2e.yml up -d --build --wait
```

The override should: set a known `JWT_SECRET_KEY` and `POSTGRES_PASSWORD` via `environment`/`--env-file e2e/.env.e2e`; replace the postgres data volume with `tmpfs` (fast, always clean, nothing persisted); remap host ports through variables (e.g. frontend `18080:80`, backend not published, or `18000:8000` only if tests need direct API access) so it cannot collide with a running dev stack; set `ENVIRONMENT=production` to test the real CORS/docs behaviour. `--wait` requires healthchecks on `backend` and `frontend` (ARCH-34 is a prerequisite; until then, poll `/api/v1/health` in `globalSetup`).

In `playwright.config.ts` use `webServer` to run the compose-up command with `url: 'http://localhost:18080/api/v1/health'` and `reuseExistingServer: !process.env.CI`, plus a `globalTeardown` that runs `docker compose -p gtdzk-e2e down -v` (skip locally with an env flag to keep the stack for debugging). `use.baseURL = 'http://localhost:18080'` (go through nginx: the same path production uses, same-origin so CORS is not a factor). Chromium only to start, `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `retries: 1` in CI.

**Database seeding.** Do not add a test-only HTTP endpoint to the app. Use three layers:
1. *Schema and bootstrap users*: free. Migration 008 seeds `admin`, `chris_personal`, `chris_work` with password `admin` and `must_change_password=true` on every fresh (tmpfs) DB.
2. *Per-run bootstrap* in `global-setup.ts`: log in as `admin/admin` through `POST /api/v1/auth/login`, call `POST /api/v1/auth/change-password` to set a known test password (the response returns a fresh token), and persist the admin storage state.
3. *Per-worker tenant isolation*: because every row is scoped by `owner_id`, parallel workers can be isolated by user rather than by DB reset. The worker-scoped fixture uses the admin token to `POST /api/v1/admin/users` (`e2e_w{workerIndex}_{runId}`), logs in with the default password `admin`, changes it, and saves `.auth/user-{worker}.json`. Test data is then created through the API (`fixtures/api.ts`) in each test's setup, never through the UI unless the UI is the thing under test. Never hard-code IDs (`p001`): IDs are global and sequence-driven, so always read them from API responses.
4. *Reset*: users who own data cannot be deleted (FK RESTRICT, ARCH-26), so isolation between *runs* is by `down -v` / tmpfs, not by cleanup. If a faster reset is needed later, add a `scripts/e2e_reset.sql` (`TRUNCATE ... RESTART IDENTITY` of entity tables, then `UPDATE id_sequences SET last_val=0`) executed with `docker compose exec -T postgres psql`.

**Auth/login handling.**
- Do the UI login once, in `auth.spec.ts` only. All other specs reuse `storageState`.
- The SPA keeps the token in `localStorage['auth_token']` (`frontend/src/api/client.ts:5`) and decodes it client-side, so the fastest reliable storage state is produced by API login: write the state with `origins: [{ origin: baseURL, localStorage: [{ name: 'auth_token', value: token }] }]`, or call `page.addInitScript` in a fixture. No cookies are involved.
- Cover the forced-password-change flow explicitly (`/change-password` redirect when `must_change_password` is true) with a fresh admin-created user; this is the app's most unusual auth path.
- For API-level checks inside E2E (isolation), use Playwright's `request` fixture with `extraHTTPHeaders: { Authorization: 'Bearer ...' }`.
- Known interaction: a wrong-password login triggers the 401 interceptor, which does `window.location.href = "/login"` (`client.ts:27-30`), reloading the page and discarding the "Incorrect username or password" message set by `LoginPage.tsx:25`. A negative-login test will fail until ARCH-24 is fixed. Do not paper over it in the test; fix the interceptor (skip redirect for `/auth/login` and when already on `/login`).

**Selectors and testability changes needed before writing specs** (small, safe frontend edits, tracked as ARCH-25):
- Prefer `getByRole`/`getByLabel`. For that, associate labels with inputs (`htmlFor`/`id`) in `components/forms/*.tsx` (login already does this); otherwise labels like "Description *" can't be reached with `getByLabel`.
- Add `data-testid` to elements that have no stable accessible name: the sidebar nav links (`Sidebar.tsx`), the `Combobox`/`TagInput` inputs, list rows (`data-testid="action-row"` with the entity ID in `data-id`), the Modal root, and graph nodes (React Flow gives `.react-flow__node` with `data-id`, which is sufficient).
- Replace `window.confirm()` flows (AdminPage delete/reset, note delete) handling with `page.on('dialog', d => d.accept())` in the relevant specs, or move them to the existing `Modal`.

**What to cover first (smoke suite, about 8-10 tests, under 3 minutes):** forced password change + login; capture inbox -> process into action; complete action and see it in History; create project -> detail page -> add note referencing it -> `IDChip` navigation; graph page renders nodes for created entities (assert on `.react-flow__node`, not pixels); import preview/commit using small fixtures; admin create/deactivate user; **isolation** (user B cannot open user A's `/projects/<id>`; API returns 404); search finds a new item; dashboard shows counts (also verifies ARCH-5 fix).

**CI wiring.** In GitHub Actions: `docker compose -p gtdzk-e2e ... up -d --build --wait`, `npx playwright install --with-deps chromium`, `npx playwright test`, always upload `playwright-report/` and traces, always `down -v`. Cache the Playwright browsers and Docker layers.

### 6.5 Testing findings

| ID | Sev | Location | Finding | Recommended fix |
|---|---|---|---|---|
| ARCH-1 | **high** | repo-wide | No automated tests, no CI, no lint/type check beyond `tsc` in the frontend build. All findings in this report would currently ship or regress unnoticed. | Execute section 6.3 in the order given: backend test harness + isolation matrix + migration test, then CI, then Playwright smoke suite. |
| ARCH-6 | medium | `backend/app/database.py:6-16`, `main.py:30-48,94-105` | Engine and `AsyncSessionLocal` are module-level singletons used directly by lifespan seeding and `/health`, bypassing `get_db`; not overridable in tests. | Build the engine in an app factory (`create_app(settings)`) or at least route `/health` and seeding through `get_db`/a sessionmaker held on `app.state`. |
| ARCH-7 | medium | `pyproject.toml` | No dev tooling in the project definition, no `tests` path in `.dockerignore`/Dockerfile strategy, no pre-commit. | Add `dev` extras (pytest, pytest-asyncio, httpx, pytest-cov, ruff, mypy), ruff config, `pre-commit`. |
| ARCH-24 | medium | `frontend/src/api/client.ts:23-33` | The 401 interceptor redirects (`window.location.href="/login"`) for *every* 401, including a failed `POST /auth/login`. A wrong password causes a full page reload and the error banner never renders. This is a user-visible bug and breaks negative-login E2E tests. | Skip the redirect when `error.config.url` ends with `/auth/login`; use the router (`navigate`) rather than a hard reload. |
| ARCH-25 | medium | `frontend/src/components/forms/*.tsx`, `pages/*` | No `data-testid`, form `<label>` elements not bound to inputs (also an accessibility defect), and `window.confirm`/`alert` used (9 occurrences). Hinders Playwright and screen readers alike. | Bind labels (`htmlFor`/`id`), add test ids per 6.4, and standardise confirmations on the `Modal`. |

---

## 7. Consolidated findings index

| ID | Sev | Area | One-line summary |
|---|---|---|---|
| ARCH-1 | high | Testing | No tests, no CI |
| ARCH-2 | high | Security/Data | Import duplicate-check not owner-scoped (`import_router.py:128`): cross-tenant ID disclosure and silent skip |
| ARCH-3 | high | Security | JWT secret: in-code default, empty-string pass-through in compose, 8-char local key, no fail-fast |
| ARCH-4 | high | Security | `admin/admin` default credentials re-seeded every startup; racy 2-worker seeding; fixed default password for new/reset users |
| ARCH-5 | high | Correctness | `asyncio.gather` on one `AsyncSession` in `/summary` |
| ARCH-6 | medium | Testability | Module-level engine/session used outside DI |
| ARCH-7 | medium | Tooling | No dev dependencies/lint/pre-commit |
| ARCH-8 | medium | Data | Global PK/sequence namespace: collisions, contention, activity leakage; needs an explicit decision |
| ARCH-9 | medium | Architecture | Owner check duplicated ~45 times with no helper or DB backstop |
| ARCH-10 | medium | Ops/Security | Port 8000 published, docs exposed, no TLS/headers, CORS hard-coded |
| ARCH-11 | medium | Architecture | Business/import logic lives in routers |
| ARCH-12 | medium | Data | Free-string `status`/`item_type`; `item_type` mutable vs ID prefix |
| ARCH-13 | medium | API | `exclude_none` PATCH cannot clear fields |
| ARCH-14 | medium | Docs | `ARCHITECTURE.md` drift (X-API-Key, context, routes, migrations, agenda import) |
| ARCH-15 | low | Feature | Issues missing from graph/search; unpaginated graph |
| ARCH-16 | low | Docs | Agenda nullability / hard-delete contradictions |
| ARCH-17 | medium | Data | Import commit + sequence resync not atomic; `ag`/`iss` not resynced |
| ARCH-18 | medium | Migrations | Model metadata does not match migrated indexes; autogenerate would be destructive |
| ARCH-19 | medium | Performance | `= ANY()` filters can't use GIN; no composite indexes; no pagination; unescaped LIKE |
| ARCH-20 | medium | Migrations | 014/017 destructive/lossy downgrades; no migration tests or backup guidance |
| ARCH-21 | low | Config | Credential-looking default URL in `alembic.ini` |
| ARCH-22 | low | Data | Range/enum rules only in Pydantic |
| ARCH-23 | medium | Security | No login throttling; bcrypt >72 byte 500; username timing |
| ARCH-24 | medium | Frontend | 401 interceptor reloads login page and hides the error |
| ARCH-25 | medium | Frontend | No test ids, unbound labels, `confirm()` dialogs |
| ARCH-26 | medium | Security/Admin | Admin self-lockout, delete-with-data 500, no reactivate |
| ARCH-27 | medium | Supply chain | Unpinned deps, no lockfile, `python-jose` |
| ARCH-28 | low | Security | JWT in localStorage with long lifetime (record as decision) |
| ARCH-29 | low | Security | No upload size cap in app |
| ARCH-30 | low | Data | Link IDs not validated |
| ARCH-31 | low | Repo | `.claude/settings.local.json` tracked despite ignore |
| ARCH-32 | medium | Ops | Migrations in CMD: safe now, unsafe on scale-out |
| ARCH-33 | medium | Ops | Root container, shell-form CMD, no HEALTHCHECK |
| ARCH-34 | medium | Ops | Health always 200 and leaks exception text; no compose healthchecks |
| ARCH-35 | medium | Ops | No logging, no error handlers, no DB timeouts |
| ARCH-36 | low | Ops | nginx headers/gzip/cache for index |
| ARCH-37 | low | Ops | No dev/e2e compose variants |
| ARCH-38 | low | Repo | Stray `openapi.json`, `gtd_obsidian.txt` |

Note on the "2 workers + `alembic upgrade head`" concern: Alembic runs once in the shell before uvicorn starts, so the two workers do not race on migrations. The real 2-worker race is `_seed_users()` in each worker's lifespan (ARCH-4); the migration race appears only on multiple containers (ARCH-32).

---

## 8. Prioritised roadmap

**Phase 0 (do now, about half a day, no design needed)**
1. ARCH-2: scope the import duplicate lookup to the owner and add a regression test later in Phase 1.
2. ARCH-3: compose `${VAR:?}`, settings validator, rotate local `.env` secret and DB password.
3. ARCH-10: stop publishing port 8000 (or bind to 127.0.0.1); disable docs in production.
4. ARCH-5: make `/summary` sequential or single-query.
5. ARCH-24: fix the 401 interceptor for `/auth/login`.

**Phase 1 (week 1): safety net**
6. ARCH-1/6/7: backend pytest harness (Postgres, savepoint session, two-tenant fixtures), tenant-isolation matrix, auth tests, `/summary`, ID-uniqueness, migration tests (empty -> head, 014, 017), ruff, dev extras.
7. CI workflow: backend + frontend jobs; `alembic check` (needs ARCH-18).
8. ARCH-9: extract `get_owned_or_404` and migrate all routers, guarded by the new matrix.
9. ARCH-18: declare indexes in models; make autogenerate clean.

**Phase 2 (week 2): security and API correctness**
10. ARCH-4: remove runtime seeding, random one-time passwords, env-driven bootstrap admin.
11. ARCH-23, ARCH-26: login throttling and password length cap; admin guard rails and 409 mapping.
12. ARCH-12, ARCH-13: `Literal` statuses, immutable `item_type`, `exclude_unset` PATCH.
13. ARCH-8 and ARCH-17: record the ID-namespace decision, atomic import with re-keying and complete sequence resync (move import persistence to a service, ARCH-11).
14. ARCH-27: lockfile, pin, evaluate PyJWT.

**Phase 3 (week 2-3): E2E**
15. ARCH-34 (healthchecks), ARCH-25 (labels/test ids), `docker-compose.e2e.yml`, `e2e/` package, auth fixtures, the 8-10 test smoke suite from 6.4, CI `e2e` job.

**Phase 4 (ongoing hardening)**
16. ARCH-32/33/35/36/37: migrate service or advisory lock, non-root image with exec entrypoint and HEALTHCHECK, logging and error handlers, nginx headers/gzip, dev compose.
17. ARCH-19: array filters via `contains`, composite indexes, pagination.
18. ARCH-14/15/16/20/21/31/38: refresh `ARCHITECTURE.md` (add decision records for global IDs, localStorage JWT, single-replica migrations), include issues in graph/search, tidy repo.

Suggested ADs to record when refreshing the architecture doc: (1) ID namespace is global and re-keyed on import; (2) tenant isolation is enforced through `get_owned_or_404` plus an automated isolation matrix; (3) migrations run as a one-shot service before the API; (4) bearer JWT in localStorage is accepted for this threat model; (5) tests run against real Postgres, never SQLite.
