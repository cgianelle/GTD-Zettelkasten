import { expect, test, unique } from "../fixtures";
import { UserApi } from "../support/api";

test("another user cannot open an entity they do not own", async ({ page, api, browser, createUser, storageStateOf }) => {
  const objective = unique("Private objective");
  const project = await api.createProject({ name: unique("Private"), objective });
  const action = await api.createAction({ description: unique("Private action"), project_ids: [project.id] });

  // Control: the owner sees it.
  await page.goto(`/projects/${project.id}`);
  await expect(page.getByTestId("project-title")).toHaveText(objective);

  const intruder = await createUser("intruder");
  const context = await browser.newContext({ storageState: await storageStateOf(intruder) });
  const intruderPage = await context.newPage();
  try {
    await intruderPage.goto(`/projects/${project.id}`);
    await expect(intruderPage.getByText("Project not found.")).toBeVisible();
    await expect(intruderPage.getByText(objective)).toHaveCount(0);

    await intruderPage.goto(`/actions/${action.id}`);
    await expect(intruderPage.getByText("Action not found.")).toBeVisible();

    await intruderPage.goto("/projects");
    await expect(intruderPage.getByTestId("project-row").filter({ hasText: objective })).toHaveCount(0);
  } finally {
    await context.close();
  }

  const intruderApi = await UserApi.forToken(intruder.token);
  try {
    expect((await intruderApi.get(`projects/${project.id}`)).status()).toBe(404);
    expect((await intruderApi.get(`actions/${action.id}`)).status()).toBe(404);
  } finally {
    await intruderApi.dispose();
  }
});
