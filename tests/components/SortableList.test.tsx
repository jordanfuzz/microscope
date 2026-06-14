import { describe, it, expect } from "vitest";
import { neighborsAfterMove } from "@/components/SortableList";
import { render, screen } from "@testing-library/react";
import { SortableList, SortableCard } from "@/components/SortableList";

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
});
