import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const E2E_ROOT = resolve(here, "..");
export const AUTH_DIR = resolve(E2E_ROOT, ".auth");
export const ADMIN_TOKEN_FILE = resolve(AUTH_DIR, "admin-token.json");

function parseEnvFile(path: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (match) values[match[1]!] = match[2]!;
  }
  return values;
}

// e2e.env is the single source of truth, shared with docker compose (--env-file).
const file = parseEnvFile(resolve(E2E_ROOT, "e2e.env"));
const read = (key: string): string => process.env[key] ?? file[key] ?? failMissing(key);

function failMissing(key: string): never {
  throw new Error(`Missing ${key} in e2e/e2e.env`);
}

export const WEB_PORT = read("E2E_WEB_PORT");
export const API_PORT = read("E2E_API_PORT");

/** The SPA through nginx: the same-origin path production uses. UI tests only talk to this. */
export const BASE_URL = `http://127.0.0.1:${WEB_PORT}`;
/** The API published on loopback for seeding; bypasses nginx's per-IP login rate limit. */
export const API_URL = `http://127.0.0.1:${API_PORT}/api/v1`;

export const ADMIN_USERNAME = "admin";
export const ADMIN_INITIAL_PASSWORD = read("ADMIN_INITIAL_PASSWORD");
export const ADMIN_PASSWORD = read("E2E_ADMIN_PASSWORD");
export const USER_PASSWORD = read("E2E_USER_PASSWORD");

export const TOKEN_KEY = "auth_token";
