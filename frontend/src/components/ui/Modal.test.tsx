import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import Modal from "./Modal";

describe("Modal", () => {
  it("is exposed as a labelled modal dialog", () => {
    render(<Modal title="New Action" onClose={() => {}}><p>body</p></Modal>);
    const dialog = screen.getByRole("dialog", { name: "New Action" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  it("has an accessibly named close button", async () => {
    const onClose = vi.fn();
    render(<Modal title="T" onClose={onClose}><p>body</p></Modal>);
    await userEvent.setup().click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes on Escape", async () => {
    const onClose = vi.fn();
    render(<Modal title="T" onClose={onClose}><p>body</p></Modal>);
    await userEvent.setup().keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("moves focus into the dialog and keeps Tab inside it", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button>outside</button>
        <Modal title="T" onClose={() => {}}>
          <input aria-label="first" />
          <button>last</button>
        </Modal>
      </>
    );
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();

    await user.tab(); // first
    await user.tab(); // last
    expect(screen.getByRole("button", { name: "last" })).toHaveFocus();
    await user.tab(); // wraps to the first focusable (Close), never to "outside"
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "last" })).toHaveFocus();
  });

  it("restores focus to the opener when closed", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>open</button>
          {open && <Modal title="T" onClose={() => setOpen(false)}><p>body</p></Modal>}
        </>
      );
    }
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "open" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "open" })).toHaveFocus();
  });

  it("does not re-subscribe or lose Escape handling when the parent passes a new onClose each render", async () => {
    const calls: string[] = [];
    const { rerender } = render(<Modal title="T" onClose={() => calls.push("first")}><p>x</p></Modal>);
    rerender(<Modal title="T" onClose={() => calls.push("second")}><p>x</p></Modal>);
    await userEvent.setup().keyboard("{Escape}");
    expect(calls).toEqual(["second"]);
  });
});
