import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Breadcrumbs } from "@/components/Breadcrumbs";

describe("Breadcrumbs", () => {
  it("renders each crumb as a link with the right href", () => {
    render(
      <Breadcrumbs
        trail={[
          { label: "World", href: "/timelines/1" },
          { label: "Event", href: "/events/2" },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "World" })).toHaveAttribute("href", "/timelines/1");
    expect(screen.getByText("Event")).toBeInTheDocument();
  });

  it("renders a labeled home link to the timelines list", () => {
    render(<Breadcrumbs trail={[{ label: "World", href: "/timelines/1" }]} />);
    expect(screen.getByRole("link", { name: "Timelines" })).toHaveAttribute("href", "/");
  });
});
