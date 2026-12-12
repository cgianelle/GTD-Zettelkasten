import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import ActionForm from "./ActionForm";
import { server } from "../../test/server";
import { renderWithProviders } from "../../test/render";

function stubLists() {
  server.use(
    http.get("*/api/v1/actions", () => HttpResponse.json([])),
    http.get("*/api/v1/projects", () => HttpResponse.json([])),
    http.get("*/api/v1/notes", () => HttpResponse.json([]))
  );
}

describe("ActionForm", () => {
  it("binds every label to its control", () => {
    stubLists();
    renderWithProviders(<ActionForm onSubmit={() => {}} onCancel={() => {}} />);

    for (const label of ["Description *", "Deadline", "Project IDs", "Delegates", "Tags", "Notes", "Linked Notes"]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });

  it("submits typed values and an empty deadline as null so it can clear the server field", async () => {
    stubLists();
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<ActionForm onSubmit={onSubmit} onCancel={() => {}} />);

    await user.type(screen.getByLabelText("Description *"), "Write the report");
    await user.click(screen.getByTestId("action-submit"));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ description: "Write the report", deadline: null });
  });

  it("does not submit without a description", async () => {
    stubLists();
    const onSubmit = vi.fn();
    renderWithProviders(<ActionForm onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.setup().click(screen.getByTestId("action-submit"));
    await waitFor(() => expect(onSubmit).not.toHaveBeenCalled());
  });
});
