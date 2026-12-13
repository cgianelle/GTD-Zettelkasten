import { expect, test, unique } from "../fixtures";

test("creates, edits and completes a next action", async ({ page, api }) => {
  const description = unique("Call the plumber");
  const revised = `${description} (before noon)`;

  await page.goto("/actions");
  await page.getByRole("button", { name: "+ New Action" }).click();

  const createDialog = page.getByRole("dialog", { name: "New Action" });
  await createDialog.getByLabel("Description *").fill(description);
  await createDialog.getByRole("button", { name: "Save" }).click();
  await expect(createDialog).toBeHidden();

  const row = page.getByTestId("action-row").filter({ hasText: description });
  await expect(row).toBeVisible();
  const actionId = await row.getAttribute("data-id");
  expect(actionId).toBeTruthy();

  await row.getByRole("button", { name: "Edit" }).click();
  const editDialog = page.getByRole("dialog", { name: "Edit Action" });
  await expect(editDialog.getByLabel("Description *")).toHaveValue(description);
  await editDialog.getByLabel("Description *").fill(revised);
  await editDialog.getByRole("button", { name: "Save" }).click();
  await expect(editDialog).toBeHidden();

  const revisedRow = page.getByTestId("action-row").filter({ hasText: revised });
  await expect(revisedRow).toBeVisible();
  await expect(revisedRow).toHaveAttribute("data-id", actionId!);

  await revisedRow.getByRole("button", { name: "Mark complete" }).click();
  await expect(page.getByTestId("action-row").filter({ hasText: revised })).toHaveCount(0);

  const stored = await api.get(`actions/${actionId}`);
  expect(stored.ok()).toBe(true);
  expect(await stored.json()).toMatchObject({ description: revised, status: "completed" });
});
