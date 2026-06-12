import { describe, it, expect, vi } from "vitest";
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
    { id: "e1", name: "First Siege", description: null, date: null },
    { id: "e2", name: "The Betrayal", description: null, date: null },
  ],
};

const actions = {
  onUpdate: vi.fn().mockResolvedValue(undefined),
  onAddEvent: vi.fn().mockResolvedValue(undefined),
};

describe("PeriodCard", () => {
  it("shows the period name and hides events until expanded", () => {
    render(<PeriodCard period={period} {...actions} />);
    expect(screen.getByText("The Long War")).toBeInTheDocument();
    expect(screen.queryByText("First Siege")).not.toBeInTheDocument();
  });

  it("reveals events inline when expanded", async () => {
    render(<PeriodCard period={period} {...actions} />);
    await userEvent.click(screen.getByRole("button", { name: /expand/i }));
    expect(screen.getByRole("link", { name: /First Siege/ })).toHaveAttribute("href", "/events/e1");
    expect(screen.getByText("The Betrayal")).toBeInTheDocument();
  });
});
