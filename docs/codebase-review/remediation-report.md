# Remediation report

Branch: `claude/codebase-remediation`. Nothing is committed or staged. `.env` was never read or edited. No Playwright/E2E tests were written (separate follow-up).

## Verification actually run

| Command | Result |
|---|---|
| `cd backend && TEST_DATABASE_URL=postgresql+asyncpg://gtduser:testpw@127.0.0.1:55432/gtdzk_test pytest -q` (throwaway Postgres 16 container) | 200 passed, 1 skipped (agenda has no DELETE endpoint) |
| same, with `--cov` (greenlet concurrency) | 94% total |
| `ruff check app tests alembic` | clean |
| `alembic check` (inside pytest) | no model/migration drift |
| Hash-locked install in a fresh venv, then the suite | 200 passed |
| `cd frontend && npx vitest run` | 34 passed (7 files) |
| `npx tsc --noEmit` | clean |
| `npm run build` | succeeds (chunk-size warning only) |
| `nginx -t` on `frontend/nginx.conf` | passes |
| Live `docker compose` stack (separate project name, loopback port, torn down) | all 3 services healthy; health 200; `/api/docs` and `/api/openapi.json` 404; port 8000 not published; backend uid 10001, PID 1 is uvicorn; `admin/admin` gives 401; login throttle gives 429; security headers present |

The user's own running stack (`codename_codename-*`) was not touched.

## Unverified / not run

- `.github/workflows/ci.yml` has never run on GitHub; its steps mirror the local commands above, and `docker compose config` was only checked locally.
- No browser E2E, and no manual browser check of the new UI (Admin page, project tabs, tag chips). Component behavior is covered by Vitest only.
- Multi-worker concurrency (login throttle is per process; ID allocation under parallel load) is reasoned about, not load-tested.
- Migrations were tested on a scratch DB for 014 and 017 and via `alembic upgrade head`; not against a copy of production data.
- ARCH-5 / CC-22 (`/summary` `asyncio.gather` on one session): **could not be reproduced** under SQLAlchemy 2.1.10 / asyncpg 0.32. The new tests pass against the original code as well. The code was still replaced by a single statement because the usage is unsupported and cost seven round trips.

## Action required from the owner

- The local `.env` has an 8-character `JWT_SECRET_KEY` and `POSTGRES_PASSWORD=changeme`. After rebuilding, the backend refuses to start in production mode until the key is rotated (`openssl rand -hex 32`). Existing sessions are invalidated by that rotation.
- `git rm --cached` for tracked artifacts (ARCH-31) was not run because it stages changes.
- Seeded accounts: set `ADMIN_INITIAL_PASSWORD` in `.env` to replace the default `admin` password on never-logged-in seeded users at next start.

## Decisions taken (report recommendation, no product input available)

- **Project IDs:** one global namespace. Import keeps free IDs, skips IDs the caller owns, re-keys IDs held by another user, rewrites in-import references, returns `project_id_map` (shown in UI). Documented as AD-1.
- Foreign rows return 404, not 403.
- `item_type` is not patchable (ignored). Null for non-nullable fields on PATCH gives 422.
- Admin-created and reset passwords are random one-time `temporary_password` values (a visible UI change: shown once in a modal).
- `/api/docs` is disabled in production; `docker-compose.dev.yml` exposes it on loopback.
- Tag chips on Actions, Waiting For, Notes and project tabs now share one purple style (previously two styles). Tag filters on the Notes page are applied client-side from one fetch instead of a `tag` query.
- Migrations still run in the backend entrypoint (single replica), documented as AD-3.

## Status by finding

Status: **Fixed**, **Partial**, **Deferred**. Findings I could not map confidently to a specific change are listed as deferred rather than claimed.

### Architecture review

| ID | Status | Notes |
|---|---|---|
| ARCH-1 | Fixed | Import scoped to owner; ID policy (AD-1); two-user import tests (failed on original code) |
| ARCH-2 | Fixed | JWT key fail-fast (min 32 chars, no placeholder outside development); `DATABASE_URL` required; compose `:?` |
| ARCH-3 | Fixed | Backend port unpublished; docs off in production; dev override file |
| ARCH-4 | Fixed | Health checks the DB, 503 on failure, no error text; compose + Dockerfile healthchecks |
| ARCH-5 | Fixed, not reproduced | See above |
| ARCH-6 | Partial | Pytest harness, isolation matrix and CI added; no E2E; no coverage gate |
| ARCH-7 | Fixed | Default-credential seeding replaced by `app.bootstrap`; no re-seeding of deleted admin; no worker race (runs once in entrypoint) |
| ARCH-8 | Fixed | Decision recorded (AD-1) |
| ARCH-9 | Fixed | Admin lockout guards; delete of a data-owning user returns 409; reactivate endpoint and UI |
| ARCH-10 | Fixed | PATCH `exclude_unset`; clearing fields works; status transitions stamp timestamps |
| ARCH-11 | Partial | Import moved to a service; lifecycle service. Other routers remain thin handlers |
| ARCH-12 | Partial | Enums in schemas and models; no DB CHECK constraints (needs a migration decision) |
| ARCH-13 | Fixed | 72-byte guard, constant-time miss, login throttle (in-memory) and nginx `limit_req` |
| ARCH-14 | Fixed | `ARCHITECTURE.md` refreshed |
| ARCH-15 | Deferred | Issues in graph/search needs a frontend graph node type |
| ARCH-16 | Deferred | Downgrade paths not made reversible |
| ARCH-17 | Fixed | python-jose replaced by PyJWT; hash-pinned lockfiles |
| ARCH-18 | Fixed | Compose/Dockerfile hardening: non-root, exec-form entrypoint, healthcheck |
| ARCH-19 | Partial | `.contains` (GIN-usable), LIKE escaping, models declare indexes; composite indexes and pagination deferred |
| ARCH-20 | Partial | Migration tests added for 014/017 and drift; no full downgrade test |
| ARCH-21 | Fixed | Models declare indexes; `alembic check` clean |
| ARCH-22 | Deferred | Not addressed |
| ARCH-23 | Fixed | Upload size cap 5 MB (413), NUL-byte rejection |
| ARCH-24 | Fixed | Config via pydantic-settings, no URL in `alembic.ini` |
| ARCH-25 | Partial | CORS from settings; tokens remain in localStorage (AD-4) |
| ARCH-26 | Fixed | `IntegrityError` handler returns 409; pool and DB timeouts |
| ARCH-27 | Fixed | Sequences synced in-transaction, `ag`/`iss` prefixes included |
| ARCH-28 | Deferred | Recorded as AD-1 (per-user keys would be breaking) |
| ARCH-29 | Fixed | `get_owned_or_404`, `CurrentUser`, shared filters used by all routers |
| ARCH-30 | Deferred | Not addressed |
| ARCH-31 | Deferred | Needs `git rm --cached` from the owner |
| ARCH-32 | Partial | Single-replica constraint documented (AD-3) |
| ARCH-33 | Fixed | Fixture/test infrastructure with real Postgres |
| ARCH-34 | Fixed | CI workflow added (not yet run remotely) |
| ARCH-35 | Partial | Logging, 409 handler, DB timeouts; request IDs and ValueError handlers deferred |
| ARCH-36 | Partial | nginx headers, gzip, no-cache for `index.html`, `server_tokens off`; nginx still runs as root |
| ARCH-37 | Partial | Dev compose added; E2E compose left for the E2E step |
| ARCH-38 | Deferred | `openapi.json` and `gtd_obsidian.txt` left in the repo root |

### Code-quality review

| ID | Status | Notes |
|---|---|---|
| CC-1 to CC-6, CC-8 to CC-16 | Fixed | Router duplication removed (`get_owned_or_404`, `apply_patch`, `save`, filters); `get_graph`, `get_heatmap`, `commit_import` split into services; magic values moved to tables/enums |
| CC-21 | Deferred | Format string in `importer.py` left as is |
| CC-22 | Fixed, not reproduced | See ARCH-5 |
| CC-23 to CC-30 | Fixed | Config, auth service, ID generator, login 401 interceptor, error extraction, 72-byte handling |
| CC-29 | Partial | Remaining duplication in some forms |
| CC-32 | Fixed | Via `lifecycle.set_status` |
| CC-35 | Partial | |
| CC-41 to CC-44 | Fixed | `ProjectDetailPage` split into header, meta and five tab components; `TagFilterBar`/`TagChip`/`useTagFilter` shared; Modal accessible (dialog role, aria-modal, labelled, focus trap and restore, close button); `ConfirmByTypingModal`, `ConfirmModal` replace `confirm()` |
| CC-47, CC-53 | Fixed | Extra `decodeURIComponent` removed; archive navigates in `onSuccess` |
| CC-60 | Fixed | Labels bound with `htmlFor`/`id` (`FormField`) in forms, Login, ChangePassword, Admin, Import; `data-testid` on forms, rows, key buttons and nav. Agenda cards on `AgendaPage`/`AgendaPersonPage` remain clickable `div`s |
| CC-61, CC-56 | Fixed | `vite-env.d.ts`; backend handler for integrity errors |
| `catch (err: any)` | Fixed | `extractApiError` |
| CC-55 | Partial | |
| CC-70 to CC-73 | Partial | Frontend and backend test suites exist; coverage is selective (backend 94%, frontend 34 tests) |
| CC-7, CC-17 to CC-20, CC-31, CC-33, CC-34, CC-45, CC-46, CC-50 to CC-52, CC-62 to CC-64, CC-75, CC-80, CC-81 | Deferred | Not addressed in this pass |
| CC-82 | Fixed | See ARCH-14 |

## Files touched

Run `git status` for the full list; summary by area:

- **Backend app:** `config.py`, `database.py`, `dependencies.py`, `main.py`, all `routers/*`, all `schemas/*`, all `models/*`, `services/auth.py`, `services/id_generator.py`; new `enums.py`, `bootstrap.py`, `entrypoint.sh`, `schemas/{base,heatmap,search}.py`, `services/{crud,lifecycle,query_filters,login_throttle,import_service,graph_builder,heatmap_buckets}.py`.
- **Backend ops:** `Dockerfile`, `.dockerignore`, `alembic.ini`, `alembic/env.py`, `alembic/versions/005_...` (unused import), `pyproject.toml`, new `requirements.lock`, `requirements-dev.lock`.
- **Backend tests (new):** `backend/tests/{conftest.py,unit/*,api/*,migrations/*}`.
- **Repo:** `docker-compose.yml`, new `docker-compose.dev.yml`, `.env.example`, new `.github/workflows/ci.yml`, `ARCHITECTURE.md`, this report.
- **Frontend infra:** `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `nginx.conf`, new `src/vite-env.d.ts`, `src/test/{setup,server,render}`.
- **Frontend code:** `api/{client,auth}.ts`, new `api/errors.ts`; `context/AuthContext.tsx`; `components/ui/{Modal,TagInput,Combobox}.tsx`, new `FormField`, `TagFilterBar`, `ConfirmModal`, `ConfirmByTypingModal`, `ListCard`, `Tabs`; new `components/project/*`; all `components/forms/*`; `components/layout/{Sidebar,TopBar}.tsx`; pages `Login`, `ChangePassword`, `Admin`, `Import`, `Notes`, `Actions`, `WaitingFor`, `ProjectDetail`, `Projects`, `WorkingGroups`, `Graph`, `Inbox`, `Someday`, `Agenda`; new `hooks/useTagFilter.ts`, `utils/omit.ts`.
- **Frontend tests (new):** `api/client.test.ts`, `context/AuthContext.test.tsx`, `pages/{LoginPage,ProjectDetailPage}.test.tsx`, `components/ui/{Modal,TagFilterBar}.test.tsx`, `components/forms/ActionForm.test.tsx`.

## How to run

```bash
# backend (needs Postgres; DB name must end in _test)
cd backend && pip install -r requirements-dev.lock
TEST_DATABASE_URL=postgresql+asyncpg://USER:PW@HOST:PORT/NAME_test pytest

# frontend
cd frontend && npm ci && npm run typecheck && npm test && npm run build
```
