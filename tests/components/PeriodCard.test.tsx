import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PeriodCard } from "@/components/PeriodCard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const period = {
  id: "p1",
  name: "The Long War",
  description: "A generation of siege.",
  date: "Year 400",
  events: [
    { id: "e1", name: "First Siege", description: null, date: null, color: null },
    { id: "e2", name: "The Betrayal", description: null, date: null, color: null },
  ],
};

const actions = {
  onUpdate: vi.fn().mockResolvedValue(undefined),
  onAddEvent: vi.fn().mockResolvedValue(undefined),
  onDelete: vi.fn().mockResolvedValue(undefined),
  onMoveEvent: vi.fn().mockResolvedValue(undefined),
};

describe("PeriodCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the period name and date, and hides events until expanded", () => {
    render(<PeriodCard period={period} {...actions} />);
    expect(screen.getByText("The Long War")).toBeInTheDocument();
    expect(screen.getByText("Year 400")).toBeInTheDocument();
    expect(screen.queryByText("First Siege")).not.toBeInTheDocument();
  });

  it("expands to reveal events when the card body is clicked", async () => {
    render(<PeriodCard period={period} {...actions} />);
    await userEvent.click(screen.getByText("The Long War"));
    expect(screen.getByRole("link", { name: /First Siege/ })).toHaveAttribute("href", "/events/e1");
  });

  it("stays expanded when a nested event is clicked", async () => {
    render(<PeriodCard period={period} {...actions} />);
    await userEvent.click(screen.getByText("The Long War")); // expand
    await userEvent.click(screen.getByRole("link", { name: /First Siege/ }));
    expect(screen.getByRole("link", { name: /The Betrayal/ })).toBeInTheDocument();
  });

  it("opens the edit drawer with current values and saves name/description/date", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<PeriodCard period={period} onUpdate={onUpdate} onAddEvent={vi.fn()} onDelete={vi.fn()} onMoveEvent={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit period" }));
    expect(screen.getByLabelText("Date")).toHaveValue("Year 400");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onUpdate).toHaveBeenCalledWith("p1", {
      name: "The Long War",
      description: "A generation of siege.",
      date: "Year 400",
    });
  });

  it("does not expand the card when the edit button is clicked", async () => {
    render(<PeriodCard period={period} {...actions} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit period" }));
    expect(screen.queryByText("First Siege")).not.toBeInTheDocument();
  });

  it("adds an event with a date through the add-event drawer", async () => {
    const onAddEvent = vi.fn().mockResolvedValue(undefined);
    render(<PeriodCard period={period} onUpdate={vi.fn()} onAddEvent={onAddEvent} onDelete={vi.fn()} onMoveEvent={vi.fn()} />);
    await userEvent.click(screen.getByText("The Long War")); // expand
    await userEvent.click(screen.getByRole("button", { name: "+ Add Event" }));
    await userEvent.type(screen.getByLabelText("Name"), "Third Siege");
    await userEvent.type(screen.getByLabelText("Date"), "Year 401");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAddEvent).toHaveBeenCalledWith("p1", {
      name: "Third Siege",
      description: "",
      date: "Year 401",
      color: "",
    });
  });

  it("adds an event with a chosen color", async () => {
    const onAddEvent = vi.fn().mockResolvedValue(undefined);
    render(<PeriodCard period={period} onUpdate={vi.fn()} onAddEvent={onAddEvent} onDelete={vi.fn()} onMoveEvent={vi.fn()} />);
    await userEvent.click(screen.getByText("The Long War")); // expand
    await userEvent.click(screen.getByRole("button", { name: "+ Add Event" }));
    await userEvent.type(screen.getByLabelText("Name"), "Fourth Siege");
    await userEvent.click(screen.getByRole("radio", { name: "Gold" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAddEvent).toHaveBeenCalledWith("p1", {
      name: "Fourth Siege",
      description: "",
      date: "",
      color: "gold",
    });
  });

  it("exposes a keyboard-accessible expand toggle with aria-expanded", async () => {
    render(<PeriodCard period={period} {...actions} />);
    const toggle = screen.getByRole("button", { name: "Expand period" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Collapse period" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: /First Siege/ })).toBeInTheDocument();
  });

  it("offers delete inside the edit drawer", async () => {
    render(<PeriodCard period={period} {...actions} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit period" }));
    expect(screen.getByRole("button", { name: "Delete period" })).toBeInTheDocument();
  });

  it("shows a drag handle for each event when expanded", async () => {
    render(<PeriodCard period={period} {...actions} />);
    await userEvent.click(screen.getByText("The Long War")); // expand
    expect(screen.getAllByRole("button", { name: "Drag to reorder" })).toHaveLength(2);
  });

  it("deletes the period after confirmation", async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(<PeriodCard period={period} onUpdate={vi.fn()} onAddEvent={vi.fn()} onDelete={onDelete} onMoveEvent={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit period" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete period" }));
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" })); // confirm button (exact name)
    expect(onDelete).toHaveBeenCalledWith("p1");
  });
});
