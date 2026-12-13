# End-to-end tests (Playwright)

Browser tests that drive the real stack (nginx + SPA + FastAPI + PostgreSQL) through docker compose. Chromium only.

## Run locally

Prerequisites: Docker with Compose v2.24+, Node 20+.

```bash
cd e2e
npm install
npx playwright install chromium     # once

npm test                  # whole suite: builds + starts the stack, runs, tears it down
npm run test:headed       # watch the browser
npm run test:ui           # Playwright UI mode
npm run test:debug        # inspector
npx playwright test tests/inbox.spec.ts            # one file
npx playwright test -g "forces a temporary"        # one test by title
npm run report            # open the last HTML report
```

Keeping the stack between runs (much faster iteration):

```bash
E2E_KEEP_STACK=1 npm test      # leaves the stack up afterwards; the next run reuses it
npm run stack:logs             # backend/nginx/postgres logs
npm run stack:down             # remove it (containers, network, tmpfs data)
```

Without `E2E_KEEP_STACK=1` the stack is destroyed after every run (`down -v`). Only the compose project
`gtdzk-e2e` is ever touched; your dev stack and your `.env` are not used.

## How the stack works

- `docker-compose.e2e.yml` (repo root) overrides the base compose file. Run with `-p gtdzk-e2e --env-file e2e/e2e.env`.
- PostgreSQL data is on tmpfs: every run starts from an empty, freshly migrated database.
- Ports are loopback-only: **18080** (nginx, what the browser uses) and **18000** (API, used only for seeding).
  Override with `E2E_WEB_PORT` / `E2E_API_PORT` in `e2e.env`. The dev stack's 80/8000 are not used.
- `e2e/e2e.env` holds throwaway secrets (32+ char JWT key, DB password, `ADMIN_INITIAL_PASSWORD`). It is the single
  source of truth for compose and for the test code (`support/env.ts`).
- `playwright.config.ts` starts the stack through its `webServer` (`scripts/stack.mjs serve` runs
  `compose up --build --wait`, then stays alive) and `global-teardown.ts` removes it.

## How auth and seeding work

Everything is set up through the API; the UI is only used where it is the thing under test.

1. `app.bootstrap` (run by the backend entrypoint) gives the seeded `admin` account `ADMIN_INITIAL_PASSWORD` and
   leaves it flagged `must_change_password`.
2. `global-setup.ts` logs in as `admin`, completes the forced password change, and stores the admin token in
   `.auth/admin-token.json` (git-ignored).
3. `fixtures/index.ts` provisions one tenant per Playwright worker (`e2e_w{worker}_{runId}`): admin API creates the
   user, the one-time temporary password is used to log in, the forced change is completed, and a `storageState`
   with the JWT under `localStorage["auth_token"]` is saved to `.auth/`. All tests start logged in as that user.
4. Rows are scoped by `owner_id`, so parallel workers cannot see each other's data. Tests create data with unique
   names and read entity IDs from API responses or `data-id` attributes; no ID is ever hard-coded.
5. Extra fixtures: `api` (REST client for the worker's user), `createUser` (another provisioned user),
   `adminPage` (a page logged in as admin).

Tests that need to be signed out use `test.use({ storageState: { cookies: [], origins: [] } })`.

## Things to know

- nginx rate-limits `POST /api/v1/auth/login` to 10/min per IP (burst 5). Seeding talks to the API port directly and
  is unaffected, but UI logins go through nginx: the suite uses 4. Many more in quick succession (for example
  `--repeat-each=3`) will return 429, which the UI shows as "Login failed".
- Users that own data cannot be deleted, so isolation between runs comes from the throwaway database, not cleanup.
- Failed tests keep a screenshot; retries (one, in CI) record a trace. Open one with
  `npx playwright show-trace test-results/<test>/trace.zip`.
- CI: `.github/workflows/e2e.yml` runs the suite and uploads `playwright-report/` and `test-results/` on failure.
