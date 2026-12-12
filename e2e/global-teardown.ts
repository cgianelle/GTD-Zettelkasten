import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { E2E_ROOT } from "./support/env";

/** Destroys the compose project (containers, network, volumes) unless E2E_KEEP_STACK=1. */
export default async function globalTeardown(): Promise<void> {
  if (process.env.E2E_KEEP_STACK === "1") {
    console.log("E2E_KEEP_STACK=1: leaving the gtdzk-e2e stack running (npm run stack:down to remove it).");
    return;
  }
  spawnSync("node", [resolve(E2E_ROOT, "scripts/stack.mjs"), "down"], { stdio: "inherit" });
}
