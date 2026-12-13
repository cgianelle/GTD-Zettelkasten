#!/usr/bin/env node
// Manage the isolated E2E docker compose stack: `node scripts/stack.mjs up|down|logs`.
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PROJECT = process.env.E2E_COMPOSE_PROJECT ?? "gtdzk-e2e";
const base = [
  "compose", "-p", PROJECT,
  "--env-file", "e2e/e2e.env",
  "-f", "docker-compose.yml",
  "-f", "docker-compose.e2e.yml",
];

const commands = {
  up: ["up", "--build", "--wait", "--wait-timeout", "300"],
  down: ["down", "-v", "--remove-orphans"],
  logs: ["logs", "--no-color", "--tail", "200"],
};

const mode = process.argv[2];
const command = commands[mode === "serve" ? "up" : mode];
if (!command) {
  console.error("usage: stack.mjs up|serve|down|logs");
  process.exit(2);
}
const result = spawnSync("docker", [...base, ...command], { cwd: repoRoot, stdio: "inherit" });
if (result.status !== 0) process.exit(result.status ?? 1);

// `serve` is what Playwright's webServer runs: it must stay alive after the stack is healthy, otherwise
// Playwright treats the exited process as a failed start. Teardown is global-teardown's job (`down -v`).
if (mode === "serve") setInterval(() => {}, 1 << 30);
