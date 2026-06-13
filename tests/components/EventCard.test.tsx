import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EventCard } from "@/components/EventCard";

describe("EventCard", () => {
  it("makes the whole event card a link including its description", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: "A long siege.", date: null }} />,
    );
    const link = screen.getByRole("link", { name: /First Siege/ });
    expect(link).toHaveAttribute("href", "/events/e1");
    expect(link).toHaveTextContent("A long siege.");
  });

  it("shows the event date when present", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: null, date: "Year 400" }} />,
    );
    expect(screen.getByText("Year 400")).toBeInTheDocument();
  });
});
