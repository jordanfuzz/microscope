import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SceneCard } from "@/components/SceneCard";

describe("SceneCard", () => {
  it("links to the scene page with its title", () => {
    render(<SceneCard scene={{ id: "s1", title: "The last council" }} />);
    expect(screen.getByRole("link", { name: /The last council/ })).toHaveAttribute("href", "/scenes/s1");
  });
});
