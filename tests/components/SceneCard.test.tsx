import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SceneCard } from "@/components/SceneCard";

describe("SceneCard", () => {
  it("links to the scene page with a plain title (no emoji)", () => {
    render(<SceneCard scene={{ id: "s1", title: "The last council" }} />);
    const link = screen.getByRole("link", { name: /The last council/ });
    expect(link).toHaveAttribute("href", "/scenes/s1");
    expect(link).not.toHaveTextContent("🎭");
  });
});
