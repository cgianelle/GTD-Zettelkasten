import { createUserAsAdmin } from "../support/api";
import { expect, test, uniqueUsername } from "../fixtures";
import { USER_PASSWORD } from "../support/env";

const LOGGED_OUT = { cookies: [], origins: [] };

test.describe("authentication (UI)", () => {
  test.describe("signed out", () => {
    test.use({ storageState: LOGGED_OUT });

    test("logs in with valid credentials and lands on the dashboard", async ({ page, workerUser }) => {
      await page.goto("/login");
      await page.getByLabel("Username").fill(workerUser.username);
      await page.getByLabel("Password").fill(workerUser.password);
      await page.getByRole("button", { name: "Sign in" }).click();

      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByTestId("user-menu")).toHaveText(workerUser.username);
    });

    test("shows the error banner and stays on /login after a wrong password", async ({ page, workerUser }) => {
      await page.goto("/login");
      await page.getByLabel("Username").fill(workerUser.username);
      await page.getByLabel("Password").fill("definitely-not-the-password");
      await page.getByRole("button", { name: "Sign in" }).click();

      await expect(page.getByRole("alert")).toHaveText("Incorrect username or password");
      await expect(page).toHaveURL(/\/login$/);
      // The form must survive (no hard reload): the typed username is still there.
      await expect(page.getByLabel("Username")).toHaveValue(workerUser.username);
      expect(await page.evaluate(() => localStorage.getItem("auth_token"))).toBeNull();
    });

    test("forces a temporary password to be replaced before the app is usable", async ({ page, adminToken }) => {
      const username = uniqueUsername("forced");
      const { temporaryPassword } = await createUserAsAdmin(adminToken, username);

      await page.goto("/login");
      await page.getByLabel("Username").fill(username);
      await page.getByLabel("Password").fill(temporaryPassword);
      await page.getByRole("button", { name: "Sign in" }).click();

      await expect(page).toHaveURL(/\/change-password$/);
      await expect(page.getByText("You must set a new password before continuing.")).toBeVisible();

      // The guard keeps the user here: the app itself is unreachable until the password is changed.
      await page.goto("/projects");
      await expect(page).toHaveURL(/\/change-password$/);

      await page.getByLabel("Current password").fill(temporaryPassword);
      await page.getByLabel("New password", { exact: true }).fill(USER_PASSWORD);
      await page.getByLabel("Confirm new password").fill(`${USER_PASSWORD}-typo`);
      await page.getByRole("button", { name: "Set new password" }).click();
      await expect(page.getByRole("alert")).toHaveText("New passwords do not match");

      await page.getByLabel("Confirm new password").fill(USER_PASSWORD);
      await page.getByRole("button", { name: "Set new password" }).click();

      await expect(page).toHaveURL(/\/dashboard$/);
      await page.reload();
      await expect(page).toHaveURL(/\/dashboard$/);
    });
  });

  test("signing out clears the session and protects the app", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByTestId("user-menu")).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();

    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem("auth_token"))).toBeNull();

    await page.goto("/projects");
    await expect(page).toHaveURL(/\/login$/);
  });
});
