import { expect, test, unique } from "../fixtures";

test("records a waiting-for item and marks it received", async ({ page, api }) => {
  const description = unique("Quote from the roofer");
  const who = "Dana Roofing";

  await page.goto("/waiting-for");
  await page.getByRole("button", { name: "+ New" }).click();
  const dialog = page.getByRole("dialog", { name: "New Waiting For" });
  await dialog.getByLabel("Description *").fill(description);
  await dialog.getByLabel("Waiting on (who)").fill(who);
  await dialog.getByLabel("Waiting on (who)").press("Enter");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByTestId("waiting-for-row").filter({ hasText: description });
  await expect(row).toBeVisible();
  await expect(row).toContainText(`Waiting on: ${who}`);
  const id = await row.getAttribute("data-id");

  await row.getByRole("button", { name: "Received" }).click();
  await expect(page.getByTestId("waiting-for-row").filter({ hasText: description })).toHaveCount(0);

  const stored = await api.get(`waiting-for/${id}`);
  expect(await stored.json()).toMatchObject({ description, status: "received" });
});
