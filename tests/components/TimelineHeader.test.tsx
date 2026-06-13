import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TimelineHeader } from "@/components/TimelineHeader";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock("@/app/actions/timelines", () => ({
  updateTimeline: vi.fn().mockResolvedValue(undefined),
  deleteTimeline: vi.fn().mockResolvedValue(undefined),
}));
import { deleteTimeline } from "@/app/actions/timelines";

describe("TimelineHeader delete", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows a delete button", () => {
    render(<TimelineHeader timelineId="t1" name="Doomed" description={null} />);
    expect(screen.getByRole("button", { name: "Delete timeline" })).toBeInTheDocument();
  });

  it("does not delete until confirmed, then deletes and navigates home", async () => {
    render(<TimelineHeader timelineId="t1" name="Doomed" description={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete timeline" }));
    expect(deleteTimeline).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" })); // confirm button (exact name)
    expect(deleteTimeline).toHaveBeenCalledWith("t1");
    expect(push).toHaveBeenCalledWith("/");
  });

  it("cancel closes the dialog without deleting", async () => {
    render(<TimelineHeader timelineId="t1" name="Doomed" description={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete timeline" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(deleteTimeline).not.toHaveBeenCalled();
    expect(screen.queryByText("Delete timeline?")).not.toBeInTheDocument();
  });
});
