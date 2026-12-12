import { expect, test, unique } from "../fixtures";

test("filters notes by tag", async ({ page, api }) => {
  const suffix = unique("t").split(" ")[1];
  const alphaTag = `alpha-${suffix}`;
  const betaTag = `beta-${suffix}`;
  const alphaNote = unique("Alpha note from the API");
  const betaNote = unique("Beta note from the API");
  const uiNote = unique("Alpha note from the UI");

  await api.createNote({ details: alphaNote, tags: [alphaTag] });
  await api.createNote({ details: betaNote, tags: [betaTag] });

  await page.goto("/notes");
  await page.getByRole("button", { name: "+ New Note" }).click();
  const dialog = page.getByRole("dialog", { name: "New Note" });
  await dialog.getByLabel("Details *").fill(uiNote);
  await dialog.getByLabel("Tags").fill(alphaTag);
  await dialog.getByLabel("Tags").press("Enter");
  await expect(dialog.getByRole("button", { name: `Remove ${alphaTag}` })).toBeVisible();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  const noteRow = (text: string) => page.getByTestId("note-row").filter({ hasText: text });
  await expect(noteRow(uiNote)).toBeVisible();
  await expect(noteRow(betaNote)).toBeVisible();

  const filter = page.getByRole("group", { name: "Filter by tag" });
  await filter.getByRole("button", { name: alphaTag }).click();
  await expect(filter.getByRole("button", { name: alphaTag })).toHaveAttribute("aria-pressed", "true");
  await expect(noteRow(alphaNote)).toBeVisible();
  await expect(noteRow(uiNote)).toBeVisible();
  await expect(noteRow(betaNote)).toHaveCount(0);

  await filter.getByRole("button", { name: "All" }).click();
  await expect(noteRow(betaNote)).toBeVisible();
});
