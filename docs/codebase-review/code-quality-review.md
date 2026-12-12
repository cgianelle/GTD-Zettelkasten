# Code-Quality Review

Scope: `backend/app` (FastAPI, async SQLAlchemy, PostgreSQL) and `frontend/src` (React 18, Vite, TypeScript, Tailwind, React Query). Read-only review against Clean Code, SOLID, DRY and Fowler's catalog. Line references are from the working tree at the time of review (about 11.8k lines tracked).

## Executive summary

The codebase is readable, consistently structured and small enough to fix cheaply. Naming is good, routers are thin, Pydantic schemas are split into Create/Update/Response, and React Query hooks are tidy. The problems come from copy-paste growth, not from bad design.

1. **There are no automated tests.** I found no test file, runner config or test dependency in the backend or frontend (`package.json` has no `test` script). Everything below is unprotected. Refactoring is therefore risky until a safety net exists.
2. **Eight backend routers repeat the same CRUD and owner scoping.** The "load, check `owner_id`, 404" block is copied about 28 times, and the `PATCH` loop, `commit/refresh` and the id-generation step are copied alongside it. Tenant isolation is enforced by hand in every handler. Forgetting it once is a data leak.
3. **A likely concurrency bug in `summary.py`.** It runs seven queries with `asyncio.gather` on one `AsyncSession`. SQLAlchemy sessions do not support concurrent use, which raises `InvalidRequestError` or "another operation is in progress" under asyncpg.
4. **A multi-user bug in the importer.** `import_router.py:128` checks duplicate projects against all users' IDs, not just the caller's. Project IDs come from the markdown file, so a second user importing `p1` has it skipped as a "duplicate". The primary key is global, so the same import also cannot succeed for two users.
5. **`PATCH` cannot clear a field.** Every update uses `model_dump(exclude_none=True)`, so a client cannot set `deadline`, `name` or `target_date` back to null.
6. **Frontend god component.** `ProjectDetailPage.tsx` (660 lines) holds 15 `useState` calls, 19 mutation hooks and 5 tab bodies. The same tag-filter-plus-card block is pasted three or more times. The pattern also recurs in `ActionsPage`, `WaitingForPage`, `NotesPage` and `AgendaPage`.
7. **God handlers.** `get_graph` (about 110 lines), `get_heatmap` (about 135 lines) and `commit_import` (about 150 lines) each do many jobs at several abstraction levels.
8. **Accessibility is thin.** There are 2 `aria-`/`role`/`alt` usages in the whole frontend. Clickable `<div>`s have no keyboard access. The modal has no `role="dialog"`, focus trap or labelled close button. Icon-only buttons rely on `title`.

## Severity key

High means a likely defect, a security or isolation risk, or a major blocker to change. Medium means a clear maintainability cost. Low means polish.

## 1. Backend findings

### 1.1 Duplication and structure

| ID | Sev | Location | Smell | Recommended refactoring |
|---|---|---|---|---|
| CC-1 | High | `routers/next_actions.py:44-98`, `waiting_for.py:44-98`, `projects.py:55-92`, `inbox.py:45-100`, `someday.py:44-92`, `agenda.py:48-107`, `issues.py:50-92`, `notes.py:43-90` | Duplicated code (G5), shotgun surgery. The block `item = await db.get(M, id); if not item or item.owner_id != current_user.id: raise 404` appears 28 times. Ownership is enforced per handler by convention only. | Extract Function into `async def get_owned_or_404(db, model, id, owner_id, label)` in `dependencies.py` or a `services/repository.py`. Better, expose it as a FastAPI dependency per resource. Then introduce a small generic `OwnedCrud[Model, Create, Update]` helper (Extract Class / Form Template Method) for list, create, get and patch. |
| CC-2 | Medium | Same routers, each `PATCH` (e.g. `next_actions.py:73-74`) | Duplicate loop `for field, value in data.model_dump(exclude_none=True).items(): setattr(...)`, then `commit; refresh`. | Extract Function `apply_update(entity, data)` and `commit_and_refresh(db, entity)`. Fold into CC-1. |
| CC-3 | High | Same `PATCH` handlers, `exclude_none=True` | Logic error by convention. A field cannot be cleared to null (deadline, name, target_date, tags to empty is fine but `None` is not). `NextActionUpdate` cannot distinguish "omitted" from "null". | Use `model_dump(exclude_unset=True)`. Add a test first that pins today's behaviour, then change it. This is a behaviour change, so do it deliberately. |
| CC-4 | Medium | `next_actions.py:14`, `waiting_for.py:14` and the other routers: `dependencies=[Depends(get_current_active_user)]` on the router and again `current_user: User = Depends(...)` per endpoint | Redundant declaration, no real harm (FastAPI caches the dependency) but it is noise and signals unclear intent. | Remove the router-level dependency, or keep it and have handlers use an `Annotated[User, Depends(...)]` alias `CurrentUser`. The alias also removes the 3-line parameter block repeated in about 40 handlers. |
| CC-5 | Medium | `next_actions.py:20-37`, `waiting_for.py:20-37`, `notes.py:19-30` | Duplicated list filters: `status` / `include_*` / `project_id` / `tag` query building, including `literal(x) == any_(Col)`. | Extract Function `filter_by_array_member(q, column, value)` and `filter_status(q, model, status, include_all)`. |
| CC-6 | Medium | `routers/graph.py:22-140` | Long Function (about 110 lines), Divergent Change. One handler queries 7 entity types and builds nodes and edges, and the blocks are near-identical. The comment "Deduplicate edges" at line 135 does not describe what the code does (it prunes dangling edges). | Decompose Conditional / Replace Loop with Pipeline. Make a per-entity "graph contributor" table (model, label getter, status filter, edge field list) driven by one loop, or one `_nodes_for_<entity>` function each. Move to `services/graph_builder.py`. Fix the misleading comment. |
| CC-7 | Medium | `routers/graph.py` and `routers/search.py:25-82` | Duplicate pattern: per-entity query then map to DTO, with the same status filters (`status == "open"`, `"active"`) hard-coded in both files and in `summary.py`. | Introduce Parameter Object or a registry of "entity kinds" with `type_key`, `model`, `active_filter`, `title_attr`. Use it from graph, search and summary. |
| CC-8 | Medium | `routers/heatmap.py:59-195` | Long Function (about 135 lines). A 5-branch `if/elif` (lines 67-100) repeats three identical lines (`bucket_labels = ...; bucket_starts = ...`) in every branch. Also raw SQL, bucket maths and DTO building are mixed. | Replace Conditional with Polymorphism or a lookup table `PERIODS = {"4w": Period(...), ...}`. Extract Function for `fetch_activity_rows`, `assign_to_buckets` and `build_entries`. Pull the pure date/bucket functions into `services/heatmap_buckets.py`. |
| CC-9 | Low | `heatmap.py:50-54` vs `32-35` | Duplicate month arithmetic (`_subtract_months` logic is re-implemented inline in `_compute_buckets`). | Reuse `_subtract_months`. |
| CC-10 | Low | `heatmap.py:164-174` | Deep nesting and a quadratic inner loop for bucket lookup. Also tz-normalisation is repeated per row. | Use `bisect` over a sorted list of tz-aware starts. Normalise once. |
| CC-11 | Low | `heatmap.py:17-29`, `search.py:19-23` | Response schemas defined inside router modules, unlike every other resource (`schemas/*.py`). Inconsistent layering. | Move to `schemas/heatmap.py` and `schemas/search.py`. |

### 1.2 Import module

| ID | Sev | Location | Smell | Recommended refactoring |
|---|---|---|---|---|
| CC-12 | High | `routers/import_router.py:128` | Bug-prone scoping. `select(Project.id)` without an owner filter treats other users' projects as duplicates. Project IDs are taken from the file (`importer.py:163`), while actions and notes get generated IDs. | Add `.where(Project.owner_id == current_user.id)` if per-user IDs are intended. Otherwise the model needs a composite key or ID remapping. This is a design question for the architect: global IDs and a global `IdSequence` interact badly with multi-tenancy. |
| CC-13 | Medium | `import_router.py:64-123` | Duplicated code. The six-way `if (c := await _read_optional(...)): files[...] = c` block is pasted in both `preview_import` and `commit_import`. | Extract Function `async def read_uploads(**uploads) -> dict[str, str]`, or a FastAPI dependency returning `ImportFiles`. |
| CC-14 | Medium | `import_router.py:100-254` | Long Function (about 150 lines). Six near-identical loops: allocate id, build entity, optionally set `created_at`, add, count. Counters are separate local variables. | Extract Function per entity (`_import_actions`, `_import_waiting_for` ...) in a `services/import_commit.py`. Extract `_with_created_at(entity, dt)` for the `replace(tzinfo=utc)` repeated six times. Return a `CommitResult` from the service. |
| CC-15 | Medium | `import_router.py:157,176,193,208,223` | N+1 writes. Each imported row calls `next_id` (SELECT FOR UPDATE plus flush). Importing 1,000 rows issues 1,000 round trips and holds the row lock for the whole import. | Add `next_ids(prefix, count, db)` that reserves a block in one UPDATE. |
| CC-16 | Low | `import_router.py:240-243` | Commit then open a second transaction for `sync_sequences`. Partial-failure window: data committed but sequences not synced, so later `next_id` can collide. | Do the sync inside the same transaction before commit. |
| CC-17 | Low | `services/importer.py:152-214` | Long Function with a manual `while` index loop and a regex-per-line `elif` chain (about 60 lines). | Replace Loop with Pipeline, or a dispatch table of `(regex, handler)`. Pure and easy to test (see section 4). |
| CC-18 | Low | `importer.py:224-264`, `349-396`, `440-461` | Duplicate: `- [ ]`/`- [x]` checkbox detection, tag extraction and date parsing to `datetime(d.year, d.month, d.day)` are repeated in every parser. | Extract Function `iter_checkbox_lines(content)` and `_to_datetime(d)`. |
| CC-19 | Low | `importer.py:480-485`, `492-499` | Inconsistent: warnings from `parse_all` are collected for projects, actions and agenda, but not for waiting_for/someday/inbox. The `actions` temp list is needless. | Collect warnings uniformly in one loop over the parsed groups. |
| CC-20 | Low | `importer.py:365` | Magic values: four string variants of "waiting on" in a list. | Use one case-insensitive regex constant. |
| CC-21 | Low | `importer.py:16` | `"%-m/%-d/%Y"` is a glibc-only format, so it is not portable (Windows or musl differences). The format is also redundant with `%m/%d/%Y`, which already accepts non-padded values. | Remove it. |

### 1.3 Correctness, error handling, async

| ID | Sev | Location | Smell | Recommended refactoring |
|---|---|---|---|---|
| CC-22 | High | `routers/summary.py:29-46` | Async misuse. `asyncio.gather(count(...) x7)` on one `AsyncSession` shares one connection concurrently. Not supported, likely raises at runtime. Also seven round trips. | Run sequentially, or better: one `UNION ALL` / scalar subqueries statement. Add an integration test that hits `/summary`. |
| CC-23 | Medium | `routers/summary.py:14` | Router has no router-level auth dependency unlike others (auth is only via the parameter). Inconsistent. | Align with CC-4. |
| CC-24 | Medium | `main.py:98-104` | Overly broad `except Exception`. Also leaks `str(e)` (DB host, driver details) to an unauthenticated endpoint. Always returns HTTP 200 even when DB is down, which breaks orchestrator health checks. | Catch `SQLAlchemyError`, log the detail, return a generic `"error"` and a 503. |
| CC-25 | Medium | `routers/admin.py:119,135,178` | Magic value and security smell: the default password `"admin"` is a module constant used for every new or reset user. | Generate a random one-time password and return it once, or read from settings. Also `frontend/src/pages/AdminPage.tsx:207` hard-codes `"admin"` in a confirm message, a second source of truth. |
| CC-26 | Medium | `config.py:9` | A default `jwt_secret_key` placeholder is accepted silently in production. | Fail fast at startup when `environment != "development"` and the key equals the placeholder. |
| CC-27 | Low | `admin.py:196-203` | Hard delete can raise an unhandled `IntegrityError` (FK `RESTRICT` on `owner_id`), giving a 500. | Catch `IntegrityError` and return 409 with a clear message. |
| CC-28 | Low | `admin.py:146-193` | Four handlers repeat `get user or 404`, then `commit/refresh`. | Same extraction as CC-1 (`get_user_or_404`). |
| CC-29 | Low | `auth.py:38-39`, `dependencies.py:27-31` | Fine overall, but `last_login_at` write is inside the request path with no failure handling, and `int(payload["sub"])` parsing is mixed into a dependency. | Extract `user_id_from_token(token)` to `services/auth.py`. Low priority. |

### 1.4 Schema, model and typing

| ID | Sev | Location | Smell | Recommended refactoring |
|---|---|---|---|---|
| CC-30 | Medium | `schemas/*.py` (e.g. `next_action.py:8-34`), `models/*.py` | Primitive Obsession. `status` is a free `str` in every schema and an `String(16)` in every model, with allowed values only in trailing comments (`next_action.py:21`). Invalid statuses such as `"banana"` are accepted by the API. `item_type` has the same issue (`schemas/project.py:9`). | Replace Type Code with Enum: `class ActionStatus(StrEnum)`, used in schemas (`Literal`/Enum) and models. Replaces about 40 string literals (`"open"`, `"completed"`, `"removed"`, `"active"`...) scattered through routers. |
| CC-31 | Low | `schemas/*.py` | Mutable defaults `= []` in Pydantic models. Safe in Pydantic v2 (copies), but inconsistent with SQLAlchemy `default=list`. | Use `Field(default_factory=list)` for consistency. |
| CC-32 | Medium | `NextActionUpdate` allows `status`, `Update` schemas generally | `PATCH` can set `status` to `"completed"` without setting `completed_at`, bypassing the `/complete` state transition. Domain rules live in routers, not in the entity. | Move transitions (`complete`, `resolve`, `reopen`, `archive`) onto the model or a domain service (Move Method), so the invariants are enforced in one place. |
| CC-33 | Medium | `models/*.py` (`project_ids`, `linked_note_ids`, `reference_ids` as `ARRAY(Text)`) | Dangling references are possible because there is no referential integrity. `graph.py:135` silently drops them. Array membership queries (`any_`) are unindexed. | Design question for the architect (association tables or GIN indexes). Flag only. |
| CC-34 | Low | `next_actions.py:55,100`, `notes.py:46` | Hidden time dependency: `date.today()`, `datetime.now(timezone.utc)` called inline across routers (about 8 sites). Also `date.today()` is server-local while others use UTC. | Inject a clock, or at least one `utcnow()` helper. |
| CC-35 | Low | `services/id_generator.py:35-52`, `routers/projects.py:46` | Magic values: prefixes (`"a"`, `"w"`, `"wg"`, `"ag"`, `"iss"`) are string literals at each call site. `sync_sequences` contains 7 near-identical SQL strings, and a function-local import at line 27. Prefix `"wg"`-vs-`"p"` selection is business logic in the router. | Introduce `EntityKind` constants. Generate the sync queries from a `(prefix, table, filter)` table. Move the import to the top. |

## 2. Frontend findings

### 2.1 Components and structure

| ID | Sev | Location | Smell | Recommended refactoring |
|---|---|---|---|---|
| CC-40 | High | `pages/ProjectDetailPage.tsx:27-660` | God Component / Large Class. 15 `useState`, 19 mutation hooks, 5 inline tab bodies, 9 inline modals, and 93 `div/button/onClick` sites. Hard to read, test or change safely. | Extract Component per tab (`ProjectActionsTab`, `ProjectWaitingForTab`, `ProjectNotesTab`, `ProjectAgendaTab`, `ProjectIssuesTab`), each owning its hooks and edit state. Replace the many `editingX` states with a single `{kind, entity}` modal state or per-tab local state. Extract `ProjectHeader`, `ProjectMeta`. |
| CC-41 | High | `ProjectDetailPage.tsx:174-218` (actions), `220-272` (waiting for), notes block after 272; also `ActionsPage.tsx:14-45`, `WaitingForPage.tsx`, `NotesPage.tsx`, `AgendaPage.tsx` | Duplicated code. The "compute `allTags`, tag filter chips, list, empty message" block is copied at least 3 times in one file and 4 more across pages. Chip styling differs slightly per copy (`purple-700` vs `violet-700`), so the UI is inconsistent. | Extract Component `<TagFilterBar tags active onChange/>` plus a `useTagFilter(items)` hook (`allTags`, `visible`, `activeTag`). Delete the IIFEs `(() => {...})()` used to hold local consts inside JSX (lines 174, 220, ~275). |
| CC-42 | Medium | `ProjectDetailPage.tsx:174,220` | IIFE inside JSX to declare variables. This is a smell that signals the missing subcomponent (CC-40). | Extract Component. |
| CC-43 | Medium | `ProjectDetailPage.tsx:527-640` | Same "edit modal with destructure-to-omit" pattern repeated per entity, e.g. `({ id: _id, created_at: _ca, completed_at: _co, status: _st, ...data })`. Server-managed field lists are duplicated in every call site and drift easily (the issue one omits `owner_id`, others do not). | Extract Function `toUpdatePayload(entity, omittedKeys)`, or have forms emit only editable fields (a form-values type separate from the entity type). |
| CC-44 | Medium | `ProjectDetailPage.tsx:561-593` | Inline delete-confirmation modal duplicates the same close handler three times (`setDeletingNote(null); setDeleteNoteConfirmId("")`). | Extract Component `<ConfirmByTypingModal>`. |
| CC-45 | Medium | `pages/InboxPage.tsx:1-40` (256 lines) | Divergent Change. Imports seven mutation hooks and seven forms, so the page knows how to create every entity. | Extract a `useProcessInboxItem(type)` hook or strategy map `{ project: {form, mutation, toDefaults}, ...}` (Replace Conditional with Polymorphism). |
| CC-46 | Medium | `pages/DashboardPage.tsx`, `GraphPage.tsx`, `AdminPage.tsx` (246), `ImportPage.tsx` (212) | Large files mixing presentational components, data shaping and handlers. | Move helper components to their own files. Pull data shaping into hooks (`useKanbanColumns`). |
| CC-47 | Low | `src/pages/ProjectDetailPage.tsx:30`, `App.tsx` | `decodeURIComponent(id!)` non-null assertion. React Router already decodes params, so this may double decode an ID containing `%`. | Remove the assertion and the extra decode (confirm with a test). |
| CC-48 | Low | Listed lines: `HeatMapPage.tsx:101`, `WaitingForPage.tsx:82`, `ActionsPage.tsx:95`, `ImportPage.tsx:170,203`, `ProjectDetailPage.tsx:153`, `SomedayPage.tsx:128` | Array index as `key` (`key={i}`). Safe only for static lists. | Use a stable key (value or id). |

### 2.2 State, data fetching, hooks

| ID | Sev | Location | Smell | Recommended refactoring |
|---|---|---|---|---|
| CC-50 | Medium | `hooks/use*.ts` (Actions, WaitingFor, Notes, Someday, Inbox, Issues, Agenda, Projects) and `api/*.ts` | Duplicate code. Eight hook files and eight API files are the same CRUD template with different URL, key and type. Query keys are string literals repeated in hooks, and also in `useEntitySuggestions.ts:9-26` and `usePeople.ts:8`. A typo creates a silent cache miss. | Extract Function `createCrudApi<T>(path)` and `createCrudHooks<T>(key, api)`. Add a `queryKeys` constant object. |
| CC-51 | Medium | `useEntitySuggestions.ts:7-33`, `usePeople.ts:5-20`, `ProjectDetailPage.tsx:44` (`useProjects()`) | Duplicated API calls. `["projects", {}]` is fetched inline with `useQuery` instead of reusing `useProjects`. The fetch-everything lists (all actions, all waiting-for, all someday, up to 60s stale) are pulled into every form to feed autocomplete. | Reuse the existing hooks. Longer term, add a server-side suggestions or search endpoint. |
| CC-52 | Medium | `hooks/*` `onSuccess: invalidateQueries({queryKey: ["actions"]})` | Cross-entity invalidation gaps. Completing an action does not invalidate `summary` or `graph`, and archiving a project does not invalidate its actions or heatmap. Likely stale dashboard counts. | Centralise invalidation (`invalidateRelated(kind)`), or keep a `queryKeys` map with dependency groups. |
| CC-53 | Low | `ProjectDetailPage.tsx:87-91` | Fire-and-forget mutation then immediate navigation: `archiveProject.mutate(id); navigate("/projects")`. Errors are lost and the list can render stale. | Navigate in `onSuccess`. |
| CC-54 | Low | `ProjectDetailPage.tsx:580` and similar | `convertNoteToIssue` runs `deleteNote.mutate` after `createIssue` success with no error handling, so partial failure silently loses data consistency (note kept, or issue missing). | Move to a single backend endpoint (transactional), or chain with explicit error handling. |
| CC-55 | Low | `context/AuthContext.tsx:19-37` | `decodeToken` and `isTokenExpired` duplicate the base64url JWT parsing. `atob` on non-ASCII payloads is lossy. `loadStoredAuth()` is executed on every render of `AuthProvider` (line 51) rather than lazily in `useState(() => ...)`. | Extract `parseJwtPayload(token)`. Use lazy initialisers. Memoise the context `value`. |
| CC-56 | Low | `api/client.ts:23-30` | Side effect in interceptor: `window.location.href = "/login"` on any 401 causes a full reload and bypasses the router, and also redirects while already on `/login` (failed login attempts return 401). | Emit an `onUnauthorized` callback registered by `AuthProvider`. Skip for the login endpoint. |

### 2.3 TypeScript strictness

`strict: true` is on. `noUnusedLocals` and `noUnusedParameters` are off (`tsconfig.json:14-15`), which hides dead code. There is no ESLint config and no `lint` script.

| ID | Sev | Location | Smell | Recommended refactoring |
|---|---|---|---|---|
| CC-60 | Medium | `pages/LoginPage.tsx:24`, `ChangePasswordPage.tsx:33`, `AdminPage.tsx:117` | `catch (err: any)` and `error as any`, which defeat strict typing on error handling. | Use `axios.isAxiosError(err)` with a typed `extractApiError(err): string` helper (also removes the duplicated `err.response?.data?.detail ?? ...` strings). |
| CC-61 | Low | `api/client.ts:3` | Cast `import.meta.env.VITE_API_BASE_URL as string` to feed `||`. | Declare `ImportMetaEnv` in `vite-env.d.ts`. |
| CC-62 | Medium | `ProjectDetailPage.tsx` `onSubmit={(data) => createAgenda.mutate(data as Partial<Agenda>, ...)}` and the same cast in `createIssue` | Unchecked casts. Form value types and API payload types are not reconciled, and `Partial<Entity>` is used for create payloads so required fields are not enforced. | Define `NextActionCreate`, `NextActionUpdate` etc. in `types/index.ts` mirroring the backend schemas. Derive form types with zod `z.infer`. |
| CC-63 | Low | `types/index.ts` | `status` fields are plain `string`, mirroring the backend primitive obsession (CC-30). | Use string-literal unions. |
| CC-64 | Low | `tsconfig.json` | `noUnusedLocals/Parameters` disabled. The `_id`, `_ca` destructuring in CC-43 is the pattern that makes enabling them noisy. | Enable them after CC-43. Add ESLint with `react-hooks/exhaustive-deps`. |

### 2.4 Accessibility basics

| ID | Sev | Location | Smell | Recommended refactoring |
|---|---|---|---|---|
| CC-70 | High | `components/ui/Modal.tsx:11-45` | No `role="dialog"`, `aria-modal`, `aria-labelledby`. No focus trap or focus restore. The close button (`×`) has no accessible name. Overlay click closes with no keyboard equivalent beyond Esc. The `useEffect` depends on `onClose`, so inline arrow handlers re-subscribe every render. | Add dialog semantics, `aria-label="Close"`, focus management on open and close. Stabilise `onClose` with `useCallback`, or hold it in a ref. |
| CC-71 | High | `ProjectDetailPage.tsx:~183,229` etc. and other list cards (about 15 `div onClick` in pages) | Clickable `<div className="card ... cursor-pointer" onClick>` is mouse-only: no `role`, `tabIndex` or key handler. Nested buttons use `stopPropagation` to dodge it. | Make the title a real `<button>` or `<Link>`, or use a stretched-link pattern. Extract one `<ListCard onActivate>` component. |
| CC-72 | Medium | Forms (`components/forms/*.tsx`), `ProjectDetailPage.tsx:~574` | Of about 60 `<label>` usages, many are likely not tied to inputs (no `htmlFor` or `id`). Only 2 `aria-/role/alt` occurrences exist in the whole app. | Pair `htmlFor` and `id` (or wrap the input). Extract a `<FormField label error>` component used by all forms. Also removes duplicated label/error markup. |
| CC-73 | Medium | Tab strip `ProjectDetailPage.tsx:~153-168`, tag chips, favourite star | Tabs have no `role="tablist"/"tab"`/`aria-selected`. Toggle chips have no `aria-pressed`. The star button relies on `title` and a glyph. | Extract an accessible `<Tabs>` component. Add `aria-pressed`, `aria-label`. |
| CC-74 | Low | `AdminPage.tsx:207-229` | Native `confirm()` is used, inconsistent with the custom modal approach elsewhere, and not testable. | Reuse the shared confirm modal (CC-44). |
| CC-75 | Low | Colour usage (`text-gray-500/600` on `gray-900`) | Low contrast for secondary text, such as the empty-state `text-gray-600 italic`. | Audit contrast to WCAG AA. |

## 3. Cross-cutting

| ID | Sev | Location | Smell | Recommended refactoring |
|---|---|---|---|---|
| CC-80 | Medium | Frontend `types/index.ts` and backend `schemas/*.py` | Hand-maintained duplicate contract. Drift is invisible (for example the frontend `Issue` carries `owner_id` that other types omit). | Generate TS types from FastAPI's `/api/openapi.json` (for example `openapi-typescript`). |
| CC-81 | Low | Repo root: `gtd_obsidian.txt`, `frontend/dist` | Stray artifacts. Confirm `dist` is gitignored (the file list I scanned excluded it, but it exists on disk). | Remove or ignore. |
| CC-82 | Low | `ARCHITECTURE.md` (523 lines) | Documentation will drift from code unless refreshed with the refactors above. | Update after the structural changes. |

## 4. Testability

### 4.1 Existing tests

There are none. A search of the backend and frontend (excluding `node_modules`) found no test files, no `pytest`/`vitest`/`jest` configuration, no test dependencies, and no `test` script. This is the single largest quality risk. Alembic has 14 migrations (the important ones are `008_add_owner_id` and `014_strip_hash_from_ids`) with no tests of data transformation.

### 4.2 What is hard to test and why

| Area | Why hard | Small refactor that unlocks it |
|---|---|---|
| Every router handler | Logic is inline with `Depends(get_db)`, `Depends(get_current_active_user)` and direct `db.execute`. There is no seam between business rules and persistence, and `db.get` plus `owner_id` checks need a real database. | Introduce a thin repository or service layer (CC-1). Test through FastAPI `TestClient` with `dependency_overrides` against a Postgres test container (arrays and `any_` need real Postgres, not SQLite). |
| `heatmap.py` | Reads `datetime.now()` directly. Bucket maths is entangled with the handler and raw SQL. | Pass `now` as a parameter. Extract `compute_period(period, now)` and `assign_to_buckets(rows, bucket_starts)` as pure functions (CC-8). The existing `_subtract_months`, `_floor_to_monday` and `_compute_buckets` are already pure, so they can be tested today. |
| `graph.py` | One 110-line function creates its own queries. | Split into pure `build_graph(entities) -> GraphResponse` and a fetch function (CC-6). |
| `services/importer.py` | Good news: pure functions of string to dataclasses, no I/O. Best test ROI in the repo. | None needed. Start here with table-driven tests (dates, statuses, tags, multi-line links, malformed input, `-` vs `—` separators). |
| `import_router.commit_import` | 150 lines mixing parsing, ID allocation and persistence. | Extract the persistence step (CC-14), test with a DB. |
| `services/id_generator.py` | Needs a row-locking Postgres. `sync_sequences` has raw SQL. | Integration test with a real DB, including two concurrent sessions. |
| `summary.py` | `gather` bug (CC-22) is only visible at runtime. | One smoke test would have caught it. |
| Frontend pages | Pages call hooks directly, and `apiClient` is a module-level singleton reading `localStorage` and `window.location`. | Provide a test `QueryClientProvider` plus MSW for the API. Extract the pure logic (tag filtering, `toUpdatePayload`, JWT parsing, kanban grouping) so it can be unit-tested without rendering. |
| `AuthContext` | Reads `localStorage` and does a global redirect on logout. | Inject storage and navigation, or wrap them (CC-55, CC-56). |
| `Modal`, forms | No a11y semantics (CC-70). `@testing-library` queries by role will fail until they are added. | Fix a11y first and it improves testability. |

### 4.3 Recommended test pyramid to introduce

1. Backend: `pytest` + `pytest-asyncio` + `httpx.AsyncClient` against a throwaway Postgres (docker-compose service or testcontainers). Priorities: tenant isolation (user A cannot read, patch or delete user B's rows, per router), `/summary`, the import round trip, `next_id` concurrency, and PATCH null-clearing.
2. Backend unit: `importer.py` parsers and `heatmap` bucket functions.
3. Frontend: `vitest` + `@testing-library/react` + MSW. First tests on `TagFilterBar` / `useTagFilter` once extracted, `Modal`, `AuthContext`, and one happy-path per page.
4. Add `pytest`, `vitest`, `ruff`, `mypy` (or pyright) and ESLint to CI.

## 5. Prioritised refactoring plan

### Phase 0: Safety net (do first, blocks everything else)

| Step | Work | Addresses |
|---|---|---|
| 0.1 | Add pytest + Postgres test fixture and a tenant-isolation parametrised test across all eight routers. Pin current behaviour. | CC-1, CC-3, CC-22 |
| 0.2 | Add characterisation tests for `importer.py` and the heatmap pure functions. | CC-8, CC-17 to CC-21 |
| 0.3 | Add vitest, testing-library and MSW. Add smoke tests for Login and ProjectDetail. | CC-40 |

### Phase 1: Quick wins (hours each, low risk)

| Step | Work | IDs |
|---|---|---|
| 1.1 | Replace `asyncio.gather` with sequential awaits (or one statement) in `summary.py`. A real defect. | CC-22 |
| 1.2 | Scope the import duplicate check by owner (decide the ID policy with the architect first). | CC-12 |
| 1.3 | Health endpoint: catch narrow exception, hide details, return 503. | CC-24 |
| 1.4 | Fail fast on the placeholder JWT secret outside development. | CC-26 |
| 1.5 | Extract `get_owned_or_404` and use it in all routers (mechanical, about 28 call sites). | CC-1 |
| 1.6 | Extract `read_uploads` in `import_router.py`. | CC-13 |
| 1.7 | Heatmap: replace the `if/elif` with a `PERIODS` table. Reuse `_subtract_months`. | CC-8, CC-9 |
| 1.8 | Frontend: `extractApiError` helper, removing `any`. Add `aria-label` and `role="dialog"` to `Modal`. | CC-60, CC-70 |
| 1.9 | Frontend: replace `key={i}` where the list is dynamic. Remove `%-m` date format. | CC-48, CC-21 |

### Phase 2: Medium changes (a day or two each)

| Step | Work | IDs |
|---|---|---|
| 2.1 | Introduce `StrEnum` statuses and item types, and use them in schemas, models and routers. | CC-30, CC-63 |
| 2.2 | `exclude_unset` PATCH semantics (behaviour change, announce it). Move state transitions onto entities. | CC-3, CC-32 |
| 2.3 | `CurrentUser` annotated dependency and shared list filters. | CC-4, CC-5 |
| 2.4 | Decompose `get_graph`, `commit_import`, `get_heatmap` into services with pure cores. | CC-6, CC-8, CC-14 |
| 2.5 | Batch ID allocation for import. Same-transaction sequence sync. | CC-15, CC-16 |
| 2.6 | Frontend: `TagFilterBar` + `useTagFilter`, then split `ProjectDetailPage` into five tab components. | CC-40 to CC-44 |
| 2.7 | Frontend: `FormField`, accessible `Tabs`, `ListCard`, `ConfirmByTypingModal`. | CC-44, CC-70 to CC-74 |
| 2.8 | Frontend: `queryKeys` constant, reuse of `useProjects`, broader invalidation. | CC-50 to CC-52 |

### Phase 3: Larger changes (design input needed)

| Step | Work | IDs |
|---|---|---|
| 3.1 | Generic `OwnedCrud` service plus `createCrudApi/Hooks` on the frontend. Evaluate carefully so the abstraction does not hide per-entity rules. | CC-1, CC-2, CC-50 |
| 3.2 | Generate TS client types from OpenAPI. Replace `Partial<Entity>` payloads. | CC-62, CC-80 |
| 3.3 | Referential integrity for array reference columns, ID policy under multi-tenancy (architect). | CC-12, CC-33 |
| 3.4 | Server-side suggestions or search for autocomplete instead of fetch-all. | CC-51 |
| 3.5 | Random initial passwords with an admin flow, and the delete-user policy. | CC-25, CC-27 |

## 6. What is already good (keep)

- Thin routers with response models on every endpoint, and Create/Update/Response schema separation.
- Parameterised SQL everywhere (the raw heatmap SQL uses bind parameters), so no injection issues seen.
- Every owned query filters by `owner_id`. The pattern is right, just manually duplicated.
- `importer.py` is pure and well documented, and the dataclass result types are clear.
- Frontend API modules use `encodeURIComponent`, and React Query is used consistently with a clean hook-per-operation layout.
- `strict` TypeScript, and almost no `any` (3 occurrences).
- Clear, intention-revealing names throughout, with a stable ubiquitous language (action, waiting for, someday, inbox, agenda).
