import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SceneCard } from "@/components/SceneCard";

describe("SceneCard", () => {
  it("links to the scene page with a plain title (no emoji)", () => {
    render(<SceneCard scene={{ id: "s1", title: "The last council", color: null }} />);
    const link = screen.getByRole("link", { name: /The last council/ });
    expect(link).toHaveAttribute("href", "/scenes/s1");
    expect(link).not.toHaveTextContent("🎭");
  });

  it("tints the card background when a color is set", () => {
    render(<SceneCard scene={{ id: "s1", title: "The last council", color: "emerald" }} />);
    // jsdom serializes the #a8e0bb hex to its rgb() form in the style attribute.
    expect(screen.getByRole("listitem").getAttribute("style")).toContain("rgb(168, 224, 187)");
  });

  it("has no inline background when color is null", () => {
    render(<SceneCard scene={{ id: "s1", title: "The last council", color: null }} />);
    expect(screen.getByRole("listitem").getAttribute("style")).toBeNull();
  });
});
