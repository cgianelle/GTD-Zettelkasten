import { mkdir, writeFile } from "node:fs/promises";
import { changePassword, newApiContext, tryLogin } from "./support/api";
import { ADMIN_INITIAL_PASSWORD, ADMIN_PASSWORD, ADMIN_TOKEN_FILE, ADMIN_USERNAME, AUTH_DIR } from "./support/env";

/**
 * Once per run: make sure the bootstrapped admin has a known final password, then publish its token for the
 * worker fixtures. app.bootstrap gave the seeded admin ADMIN_INITIAL_PASSWORD with must_change_password=true,
 * so on a fresh stack the forced password change is completed here, through the API.
 */
export default async function globalSetup(): Promise<void> {
  process.env.E2E_RUN_ID = Date.now().toString(36);

  const api = await newApiContext();
  try {
    // A kept (reused) stack already went through the change; probe the final password first.
    const session =
      (await tryLogin(api, ADMIN_USERNAME, ADMIN_PASSWORD)) ??
      (await changeInitialPassword(api));
    await mkdir(AUTH_DIR, { recursive: true });
    await writeFile(ADMIN_TOKEN_FILE, JSON.stringify({ token: session.token }));
  } finally {
    await api.dispose();
  }
}

async function changeInitialPassword(api: Awaited<ReturnType<typeof newApiContext>>) {
  const initial = await tryLogin(api, ADMIN_USERNAME, ADMIN_INITIAL_PASSWORD);
  if (!initial) {
    throw new Error(
      "Admin login failed with both the initial and the final E2E password. " +
        "Is a stale stack running with a different database? Run `npm run stack:down` in e2e/.",
    );
  }
  const token = initial.mustChangePassword
    ? await changePassword(initial.token, ADMIN_INITIAL_PASSWORD, ADMIN_PASSWORD)
    : initial.token;
  return { token, mustChangePassword: false };
}
