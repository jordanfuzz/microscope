import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SceneListClient } from "@/components/SceneListClient";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const scenes = [
  { id: "s1", title: "Opening", color: null },
  { id: "s2", title: "Climax", color: null },
];

describe("SceneListClient", () => {
  it("renders scenes in order as links to their scene pages", () => {
    render(<SceneListClient scenes={scenes} onMove={vi.fn()} />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/scenes/s1", "/scenes/s2"]);
  });
});
