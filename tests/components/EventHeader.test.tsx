import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EventHeader } from "@/components/EventHeader";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock("@/app/actions/events", () => ({
  updateEvent: vi.fn().mockResolvedValue(undefined),
  deleteEvent: vi.fn().mockResolvedValue(undefined),
}));
import { deleteEvent, updateEvent } from "@/app/actions/events";

describe("EventHeader", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders the current event date", () => {
    render(<EventHeader eventId="e1" timelineId="t1" name="The Betrayal" description={null} date="Year 400" color={null} />);
    expect(screen.getByText("Year 400")).toBeInTheDocument();
  });

  it("shows a delete button", () => {
    render(<EventHeader eventId="e1" timelineId="t1" name="The Betrayal" description={null} date={null} color={null} />);
    expect(screen.getByRole("button", { name: "Delete event" })).toBeInTheDocument();
  });

  it("deletes after confirm and navigates to the owning timeline", async () => {
    render(<EventHeader eventId="e1" timelineId="t1" name="The Betrayal" description={null} date={null} color={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete event" }));
    expect(deleteEvent).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" })); // confirm
    expect(deleteEvent).toHaveBeenCalledWith("e1");
    expect(push).toHaveBeenCalledWith("/timelines/t1");
  });

  it("updates the color when a swatch is chosen from the header picker", async () => {
    render(<EventHeader eventId="e1" timelineId="t1" name="The Betrayal" description={null} date={null} color={null} />);
    await userEvent.click(screen.getByRole("button", { name: /Color/ }));
    await userEvent.click(screen.getByRole("radio", { name: "Sky" }));
    expect(updateEvent).toHaveBeenCalledWith("e1", { color: "sky" });
  });
});
