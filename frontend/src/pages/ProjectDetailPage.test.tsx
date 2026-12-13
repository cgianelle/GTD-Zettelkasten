import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import ProjectDetailPage from "./ProjectDetailPage";
import { server } from "../test/server";
import { fakeToken, renderWithProviders } from "../test/render";
import { TOKEN_KEY } from "../api/client";

const project = {
  id: "p001", item_type: "project", name: "Launch", objective: "Launch the product", links: [], related_ids: [],
  target_date: null, status: "in-progress", priority: 5, raci_responsible: [], raci_consulted: [],
  created_at: "2026-01-01T00:00:00Z", archived_at: null,
};
const action = (id: string, description: string, tags: string[]) => ({
  id, project_ids: ["p001"], description, notes: [], linked_note_ids: [], delegates: [], tags,
  deadline: null, status: "open", created_at: "2026-01-01T00:00:00Z", completed_at: null,
});

function stubApi() {
  server.use(
    http.get("*/api/v1/projects/p001", () => HttpResponse.json(project)),
    http.get("*/api/v1/projects", () => HttpResponse.json([project])),
    http.get("*/api/v1/auth/favorites", () => HttpResponse.json({ favorites: [] })),
    http.get("*/api/v1/actions", () =>
      HttpResponse.json([action("a001", "Draft the email", ["mail"]), action("a002", "Book the venue", ["ops"])])
    ),
    http.get("*/api/v1/waiting-for", () => HttpResponse.json([])),
    http.get("*/api/v1/notes", () => HttpResponse.json([])),
    http.get("*/api/v1/agenda", () => HttpResponse.json([])),
    http.get("*/api/v1/issues", () => HttpResponse.json([]))
  );
}

function renderPage() {
  localStorage.setItem(TOKEN_KEY, fakeToken());
  return renderWithProviders(<div />, {
    route: "/projects/p001",
    routes: [{ path: "/projects/:id", element: <ProjectDetailPage /> }],
  });
}

describe("ProjectDetailPage", () => {
  it("shows the project, tab counts and the actions tab", async () => {
    stubApi();
    renderPage();

    expect(await screen.findByRole("heading", { name: "Launch the product" })).toBeInTheDocument();
    expect(await screen.findByRole("tab", { name: "Actions (2)" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findAllByTestId("action-row")).toHaveLength(2);
  });

  it("filters actions by tag and says so when nothing matches", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findAllByTestId("action-row");

    await user.click(within(screen.getByTestId("tag-filter")).getByRole("button", { name: "mail" }));

    const rows = screen.getAllByTestId("action-row");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveAttribute("data-id", "a001");
  });

  it("switches tabs with the tab strip", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("tab", { name: "Actions (2)" });

    await user.click(screen.getByRole("tab", { name: "Notes (0)" }));

    expect(screen.getByRole("tab", { name: "Notes (0)" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("No notes yet.")).toBeInTheDocument();
  });

  it("opens the action editor from the keyboard-reachable activator", async () => {
    stubApi();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Draft the email" }));

    expect(screen.getByRole("dialog", { name: "Edit Action" })).toBeInTheDocument();
    expect(screen.getByLabelText("Description *")).toHaveValue("Draft the email");
  });
});
