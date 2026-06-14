import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { neighborsAfterMove, SortableList, SortableCard } from "@/components/SortableList";

describe("neighborsAfterMove", () => {
  const ids = ["a", "b", "c", "d"];

  it("moving c between a and b yields before=a, after=b", () => {
    // c (index 2) dropped at index 1
    expect(neighborsAfterMove(ids, "c", 1)).toEqual({ beforeId: "a", afterId: "b" });
  });

  it("moving to the top yields before=null", () => {
    expect(neighborsAfterMove(ids, "c", 0)).toEqual({ beforeId: null, afterId: "a" });
  });

  it("moving to the bottom yields after=null", () => {
    expect(neighborsAfterMove(ids, "a", 3)).toEqual({ beforeId: "d", afterId: null });
  });
});

describe("SortableCard", () => {
  it("renders its child as a whole-card draggable with no separate handle", () => {
    render(
      <SortableList ids={["a"]} onMove={() => {}} strategy="grid">
        <SortableCard id="a">
          <span>card body</span>
        </SortableCard>
      </SortableList>,
    );
    expect(screen.getByText("card body")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Drag to reorder" })).not.toBeInTheDocument();
  });

  it("suppresses the navigation click after a drag (pointer moved past threshold)", () => {
    render(
      <SortableList ids={["a"]} onMove={() => {}} strategy="grid">
        <SortableCard id="a">
          <a href="#scene">go</a>
        </SortableCard>
      </SortableList>,
    );
    const link = screen.getByText("go");
    fireEvent.pointerDown(link, { clientX: 0, clientY: 0 });
    // fireEvent.click returns false when the event was cancelled (preventDefault called).
    const notCancelled = fireEvent.click(link, { clientX: 50, clientY: 50 });
    expect(notCancelled).toBe(false);
  });

  it("allows a click with minor pointer drift to navigate", () => {
    render(
      <SortableList ids={["a"]} onMove={() => {}} strategy="grid">
        <SortableCard id="a">
          <a href="#scene">go</a>
        </SortableCard>
      </SortableList>,
    );
    const link = screen.getByText("go");
    fireEvent.pointerDown(link, { clientX: 0, clientY: 0 });
    // A few pixels of drift during a click should still count as a click.
    const notCancelled = fireEvent.click(link, { clientX: 5, clientY: 0 });
    expect(notCancelled).toBe(true);
  });

  it("allows a plain click with no drag movement to navigate", () => {
    render(
      <SortableList ids={["a"]} onMove={() => {}} strategy="grid">
        <SortableCard id="a">
          <a href="#scene">go</a>
        </SortableCard>
      </SortableList>,
    );
    const link = screen.getByText("go");
    fireEvent.pointerDown(link, { clientX: 10, clientY: 10 });
    const notCancelled = fireEvent.click(link, { clientX: 11, clientY: 11 });
    expect(notCancelled).toBe(true);
  });
});
