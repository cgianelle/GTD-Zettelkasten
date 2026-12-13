import { expect, test, unique } from "../fixtures";

test("creates a project and works through its detail tabs", async ({ page, api }) => {
  const name = unique("Garden");
  const objective = `Replant the back garden (${name})`;

  await page.goto("/projects");
  await page.getByRole("button", { name: "+ New Project" }).click();
  const dialog = page.getByRole("dialog", { name: "New Project" });
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Objective *").fill(objective);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  const card = page.getByTestId("project-row").filter({ hasText: name });
  await expect(card).toBeVisible();
  const projectId = await card.getAttribute("data-id");
  expect(projectId).toBeTruthy();

  await card.getByRole("link", { name: objective }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${projectId}$`));
  await expect(page.getByTestId("project-title")).toHaveText(objective);

  const tabs = page.getByRole("tablist", { name: "Project contents" });
  await expect(tabs.getByRole("tab", { name: "Actions (0)" })).toHaveAttribute("aria-selected", "true");

  // Add an action from inside the project: it is linked to the project automatically.
  const description = unique("Buy compost");
  await page.getByRole("button", { name: "+ Add Action" }).click();
  const actionDialog = page.getByRole("dialog", { name: "New Action" });
  await actionDialog.getByLabel("Description *").fill(description);
  await actionDialog.getByRole("button", { name: "Save" }).click();
  await expect(actionDialog).toBeHidden();
  await expect(tabs.getByRole("tab", { name: "Actions (1)" })).toBeVisible();
  await expect(page.getByTestId("project-actions-tab").getByText(description)).toBeVisible();

  // Data arranged through the API shows up in the other tabs.
  const noteText = unique("Soil is clay-heavy");
  await api.createNote({ details: noteText, reference_ids: [projectId!] });
  await page.reload();

  await tabs.getByRole("tab", { name: "Notes (1)" }).click();
  await expect(page.getByTestId("project-notes-tab").getByText(noteText)).toBeVisible();

  await tabs.getByRole("tab", { name: "Waiting For (0)" }).click();
  await expect(page.getByTestId("project-waiting-for-tab")).toBeVisible();
  await tabs.getByRole("tab", { name: "Agenda (0)" }).click();
  await expect(page.getByTestId("project-agenda-tab")).toBeVisible();
  await tabs.getByRole("tab", { name: "Issues (0)" }).click();
  await expect(page.getByTestId("project-issues-tab")).toBeVisible();
});
