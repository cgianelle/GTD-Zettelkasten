import { describe, expect, it } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TagFilterBar from "./TagFilterBar";
import { useTagFilter } from "../../hooks/useTagFilter";

describe("TagFilterBar", () => {
  it("renders nothing without tags", () => {
    const { container } = render(<TagFilterBar tags={[]} activeTag="" onChange={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("marks the active tag as pressed and 'All' when nothing is active", () => {
    render(<TagFilterBar tags={["a", "b"]} activeTag="b" onChange={() => {}} />);
    expect(screen.getByRole("button", { name: "b" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "a" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");
  });

  it("selects a tag, deselects the active tag, and resets with All", async () => {
    const seen: string[] = [];
    const user = userEvent.setup();
    render(<TagFilterBar tags={["a", "b"]} activeTag="a" onChange={(t) => seen.push(t)} />);
    await user.click(screen.getByRole("button", { name: "b" }));
    await user.click(screen.getByRole("button", { name: "a" }));
    await user.click(screen.getByRole("button", { name: "All" }));
    expect(seen).toEqual(["b", "", ""]);
  });
});

describe("useTagFilter", () => {
  const items = [
    { id: 1, tags: ["x", "y"] },
    { id: 2, tags: ["y"] },
    { id: 3, tags: [] as string[] },
  ];

  it("lists distinct sorted tags and shows everything by default", () => {
    const { result } = renderHook(() => useTagFilter(items));
    expect(result.current.allTags).toEqual(["x", "y"]);
    expect(result.current.visible).toHaveLength(3);
  });

  it("filters to the active tag and toggles it off again", () => {
    const { result } = renderHook(() => useTagFilter(items));
    act(() => result.current.toggleTag("y"));
    expect(result.current.visible.map((i) => i.id)).toEqual([1, 2]);
    act(() => result.current.toggleTag("y"));
    expect(result.current.visible).toHaveLength(3);
  });
});
