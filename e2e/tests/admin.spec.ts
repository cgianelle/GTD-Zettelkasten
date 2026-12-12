import { expect, test, uniqueUsername } from "../fixtures";
import { newApiContext, tryLogin } from "../support/api";

test("admin creates a user and sees the one-time temporary password", async ({ adminPage: page }) => {
  const username = uniqueUsername("admin_ui");

  await page.goto("/admin");
  await page.getByRole("button", { name: "New User" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByRole("button", { name: "Create" }).click();

  const modal = page.getByRole("dialog", { name: "Temporary password" });
  await expect(modal).toBeVisible();
  await expect(modal).toContainText(username);
  const temporaryPassword = (await modal.getByTestId("temporary-password").textContent())?.trim() ?? "";
  expect(temporaryPassword.length).toBeGreaterThanOrEqual(12);

  await modal.getByRole("button", { name: "Done" }).click();
  await expect(modal).toBeHidden();
  await expect(page.getByTestId(`admin-user-row-${username}`)).toBeVisible();

  // The displayed password is real, and it is a temporary one.
  const api = await newApiContext();
  try {
    const session = await tryLogin(api, username, temporaryPassword);
    expect(session?.mustChangePassword).toBe(true);
  } finally {
    await api.dispose();
  }
});
