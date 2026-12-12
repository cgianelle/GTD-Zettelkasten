import { expect, test, unique } from "../fixtures";

test("captures an inbox item and processes it into a next action", async ({ page }) => {
  const content = unique("Renew passport");

  await page.goto("/inbox");
  await page.getByRole("button", { name: "+ Capture" }).click();
  const captureDialog = page.getByRole("dialog", { name: "Capture to Inbox" });
  await captureDialog.getByLabel("Content *").fill(content);
  await captureDialog.getByRole("button", { name: "Capture" }).click();
  await expect(captureDialog).toBeHidden();

  const inboxRow = page.getByTestId("inbox-row").filter({ hasText: content });
  await expect(inboxRow).toBeVisible();

  await inboxRow.getByRole("button", { name: "Process" }).click();
  const chooser = page.getByRole("dialog", { name: "Process Inbox Item" });
  await chooser.getByRole("button", { name: "Action", exact: true }).click();
  await chooser.getByRole("button", { name: "Next →" }).click();

  const actionDialog = page.getByRole("dialog", { name: "New Action" });
  await expect(actionDialog.getByLabel("Description *")).toHaveValue(content);
  await actionDialog.getByRole("button", { name: "Save" }).click();
  await expect(actionDialog).toBeHidden();

  await expect(page.getByTestId("inbox-row").filter({ hasText: content })).toHaveCount(0);

  await page.getByTestId("nav-actions").click();
  await expect(page.getByTestId("action-row").filter({ hasText: content })).toBeVisible();
});
