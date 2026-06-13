import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EventCard } from "@/components/EventCard";

describe("EventCard", () => {
  it("makes the whole event card a link including its description", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: "A long siege.", date: null, color: null }} />,
    );
    const link = screen.getByRole("link", { name: /First Siege/ });
    expect(link).toHaveAttribute("href", "/events/e1");
    expect(link).toHaveTextContent("A long siege.");
  });

  it("shows the event date when present", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: null, date: "Year 400", color: null }} />,
    );
    expect(screen.getByText("Year 400")).toBeInTheDocument();
  });

  it("tints the card background when a color is set", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: null, date: null, color: "sky" }} />,
    );
    // jsdom serializes the #a8d4f5 hex to its rgb() form in the style attribute.
    expect(screen.getByRole("listitem").getAttribute("style")).toContain("rgb(168, 212, 245)");
  });

  it("has no inline background when color is null", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: null, date: null, color: null }} />,
    );
    expect(screen.getByRole("listitem").getAttribute("style")).toBeNull();
  });
});
