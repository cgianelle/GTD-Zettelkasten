import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { test as base, type Page } from "@playwright/test";
import { provisionUser, UserApi, type TestUser } from "../support/api";
import { ADMIN_TOKEN_FILE, AUTH_DIR, BASE_URL, TOKEN_KEY, USER_PASSWORD } from "../support/env";

type StorageState = { cookies: []; origins: { origin: string; localStorage: { name: string; value: string }[] }[] };

/** The SPA keeps its JWT in localStorage (api/client.ts), so that is all a logged-in browser needs. */
function storageStateFor(token: string): StorageState {
  return { cookies: [], origins: [{ origin: BASE_URL, localStorage: [{ name: TOKEN_KEY, value: token }] }] };
}

async function saveStorageState(name: string, token: string): Promise<string> {
  await mkdir(AUTH_DIR, { recursive: true });
  const path = resolve(AUTH_DIR, `${name}.json`);
  await writeFile(path, JSON.stringify(storageStateFor(token)));
  return path;
}

async function readAdminToken(): Promise<string> {
  return JSON.parse(await readFile(ADMIN_TOKEN_FILE, "utf8")).token;
}

/** Unique within a run and across workers, for names that must not collide inside one user's data. */
export function unique(prefix: string): string {
  return `${prefix} ${Math.random().toString(36).slice(2, 8)}`;
}

/** A username unique across runs, workers and tests. */
export function uniqueUsername(label: string): string {
  return `e2e_${label}_${process.env.E2E_RUN_ID ?? "local"}_${Math.random().toString(36).slice(2, 6)}`;
}

interface TestFixtures {
  /** REST client authenticated as this worker's user, for arranging data without the UI. */
  api: UserApi;
  /** Provisions another ordinary user (admin API, temp password, forced change) and returns its login. */
  createUser: (label: string) => Promise<TestUser>;
  /** A page logged in as the seeded admin account. */
  adminPage: Page;
  /** Storage state for a given user, for contexts that act as someone else. */
  storageStateOf: (user: TestUser) => Promise<string>;
}

interface WorkerFixtures {
  workerUser: TestUser;
  adminToken: string;
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  adminToken: [
    async ({}, use) => {
      await use(await readAdminToken());
    },
    { scope: "worker" },
  ],

  // One tenant per worker: every row is scoped by owner_id, so parallel workers cannot see each other's data.
  workerUser: [
    async ({ adminToken }, use, workerInfo) => {
      const username = `e2e_w${workerInfo.workerIndex}_${process.env.E2E_RUN_ID ?? "local"}`;
      await use(await provisionUser(adminToken, username, USER_PASSWORD));
    },
    { scope: "worker" },
  ],

  // Every test starts logged in as the worker's user unless it overrides storageState.
  storageState: async ({ workerUser }, use) => {
    await use(await saveStorageState(workerUser.username, workerUser.token));
  },

  api: async ({ workerUser }, use) => {
    const api = await UserApi.forToken(workerUser.token);
    await use(api);
    await api.dispose();
  },

  createUser: async ({ adminToken }, use, testInfo) => {
    const prefix = `e2e_t${testInfo.workerIndex}_${process.env.E2E_RUN_ID ?? "local"}`;
    let counter = 0;
    await use((label) => provisionUser(adminToken, `${prefix}_${label}${counter++}`, USER_PASSWORD));
  },

  storageStateOf: async ({}, use) => {
    await use((user) => saveStorageState(user.username, user.token));
  },

  adminPage: async ({ browser, adminToken }, use) => {
    const context = await browser.newContext({
      baseURL: BASE_URL,
      storageState: storageStateFor(adminToken),
    });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
});

export { expect } from "@playwright/test";
