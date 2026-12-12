# E2E report (Playwright)

Branch `claude/codebase-remediation`. Nothing committed or pushed. `.env` was never read, edited or printed; the E2E stack
uses only the throwaway values in `e2e/e2e.env`. The developer's running stack (`codename_codename-*`, ports 80/8000) was
not touched; only the compose project `gtdzk-e2e` was started and removed.

## What was built

| Path | Purpose |
|---|---|
| `e2e/package.json`, `tsconfig.json`, `.gitignore`, `package-lock.json` | Own package; only `@playwright/test` (1.66), `typescript`, `@types/node`. Ignores `node_modules`, `test-results`, `playwright-report`, `blob-report`, `.auth`. |
| `e2e/playwright.config.ts` | Chromium only; `retries: 1` and 2 workers in CI; `trace: "on-first-retry"`; screenshot on failure; `webServer` runs `node scripts/stack.mjs serve` (compose `up --build --wait`, then stays alive) with `url` = `/api/v1/health` via nginx; `reuseExistingServer` outside CI; `globalSetup` / `globalTeardown`. |
| `docker-compose.e2e.yml` (repo root) | Override for `-p gtdzk-e2e`: Postgres data on tmpfs, nginx on `127.0.0.1:18080`, API on `127.0.0.1:18000` (seeding only), `restart: "no"`, 3 s backend healthcheck interval. |
| `e2e/e2e.env` | Throwaway secrets: 32+ char JWT key, DB password, `ADMIN_INITIAL_PASSWORD` (consumed by `app.bootstrap`), final admin/user passwords, ports. Passed to compose with `--env-file` (so the repo `.env` is never loaded) and parsed by `support/env.ts`: single source of truth. Not git-ignored on purpose (root `.gitignore` ignores `.env.*`, hence the name). |
| `e2e/scripts/stack.mjs` | `up`, `serve`, `down`, `logs` for the compose project; npm scripts `stack:up/down/logs`. |
| `e2e/global-setup.ts` | Logs in as the bootstrapped `admin` (via API port), completes the forced password change if still required (probes the final password first, so a kept stack works), writes `.auth/admin-token.json`, sets `E2E_RUN_ID`. |
| `e2e/global-teardown.ts` | `compose down -v` unless `E2E_KEEP_STACK=1`. |
| `e2e/fixtures/index.ts` | Worker-scoped tenant `e2e_w{n}_{runId}` created through the admin API (temp password, forced change, `storageState` with `localStorage["auth_token"]`); fixtures `api`, `createUser`, `adminPage`, `storageStateOf`, helpers `unique`, `uniqueUsername`. |
| `e2e/support/{env,api}.ts` | Env loading; typed API helpers (login, change-password, admin create user, `provisionUser`, `UserApi.createProject/Action/Note/Inbox`). IDs always come from responses. |
| `e2e/tests/*.spec.ts` | The smoke suite below. |
| `.github/workflows/e2e.yml` | Separate job: `npm ci`, typecheck, `playwright install --with-deps chromium`, run; on failure dumps compose logs and uploads `playwright-report/` + `test-results/` (traces); always `down -v`. |
| `e2e/README.md` | Local run (headed, UI, single test, keep stack), stack and seeding explanation, caveats. |

No frontend changes were needed: the remediation had already added `data-testid`s and bound `label`/`id` everywhere the
suite touches. Selectors are `getByRole` / `getByLabel` first, `getByTestId` for list rows (`action-row`, `project-row`,
`inbox-row`, `note-row`, `waiting-for-row`, `user-menu`, `project-title`, tab panels, `temporary-password`). Waiting is
always on UI state (`expect(...)` auto-retry); no fixed sleeps.

## Tests (11) and results

| # | Test | Result in my runs |
|---|---|---|
| 1 | auth: logs in with valid credentials and lands on the dashboard | pass |
| 2 | auth: wrong password shows the error banner, stays on `/login`, form kept, no token stored | pass |
| 3 | auth: forced password change (temp password login, `/change-password` guard blocks `/projects`, mismatch error, success, survives reload) | pass |
| 4 | auth: sign out clears the token and protects routes | pass |
| 5 | actions: create, edit, complete (verified against the API: `status: completed`) | pass |
| 6 | projects: create, open detail, Actions tab add + live counts, Notes tab, Waiting For / Agenda / Issues tabs render | pass |
| 7 | inbox: capture, process into an action (prefilled form), inbox row gone, action listed | pass |
| 8 | notes: create with tag via UI, filter by tag (`aria-pressed`), "All" resets | pass |
| 9 | waiting-for: create with "who", appears, "Received" removes it (API: `status: received`) | pass |
| 10 | isolation: user B gets "Project not found." / "Action not found.", empty project list, API 404 for both; owner control sees the project | pass |
| 11 | admin: create user, one-time password modal, row appears, the shown password logs in with `must_change_password: true` | pass |

Runs against the compose stack (all with teardown verified: no `gtdzk-e2e` containers, networks or volumes left; dev stack still up):

1. First run: 8 pass, 3 fail. All three were mistakes in my tests (status values `done`/`resolved` vs the app's `completed`/`received`; an unescaped regex in a link name). Fixed in the tests; no assertion weakened.
2. Plain run: 11/11 (24 s). Plain run with `E2E_KEEP_STACK=1` then a second run reusing it: 11/11 both (exercises the "admin password already changed" path and `reuseExistingServer`). Plain run again: 11/11.
3. `CI=1` (2 workers, 1 retry): 11/11 twice.
4. `CI=1 --repeat-each=3` (33 executions): 32 pass, 1 flaky (passed on retry). Cause is not a test race: nginx's `limit_req` on `/auth/login` (10/min, burst 5) returned 429 because `--repeat-each=3` triples the 4 UI logins within seconds. A second `--repeat-each=3` run reproduced it. A normal run uses 4 UI logins, inside the burst. Documented in the README.

## Bugs found

No functional application bug was exposed by the suite; no `test.fixme` was needed. Confirmed working: the 401 interceptor fix (error banner is shown, no reload), forced password flow and route guard, owner scoping (404 in UI and API), `temporary_password` one-time flow.

Observation (not fixed, not blocking, a UX nit): a 429 from nginx's login rate limit (non-JSON body) is shown to the user as the generic "Login failed", not as "too many attempts". The backend's own 429 has a proper message. Recorded rather than changed.

## Unverified / limits

- `.github/workflows/e2e.yml` has not run on GitHub. Locally I only ran its steps in spirit (`npm run typecheck`, the suite). `playwright install --with-deps` and the artifact upload paths are untested; compose `!override` needs Compose >= 2.24 (ubuntu-latest has it; local was v5.4).
- Docker layers were cached in my runs, so a cold build (the CI case, and the 10-minute `webServer` timeout) was not measured.
- Headed, UI mode and debug mode were not run (no display here); only headless runs. Traces on retry were configured but I did not open one.
- I did not mutation-check the tests (e.g. reintroduce the old interceptor bug to prove test 2 goes red).
- Not covered by the suite (the architecture review listed them): import preview/commit, graph, search, dashboard counts, history, archive. `window.confirm` flows were replaced by modals in the remediation; admin reset/deactivate/delete modals are not exercised.
- Ctrl-C of a local run may skip `global-teardown`; clean up with `npm run stack:down` in `e2e/`.
- The first run under `-p gtdzk-e2e` builds images named `gtdzk-e2e-backend` / `gtdzk-e2e-frontend`; they remain as local image cache after teardown.
