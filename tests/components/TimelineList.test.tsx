import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TimelineList } from "@/components/TimelineList";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("TimelineList", () => {
  const timelines = [
    { id: "1", name: "Aether", description: "A floating world" },
    { id: "2", name: "Deeps", description: null },
  ];

  it("lists timelines as links to their pages", () => {
    render(<TimelineList timelines={timelines} onCreate={vi.fn()} />);
    expect(screen.getByRole("link", { name: /Aether/ })).toHaveAttribute("href", "/timelines/1");
    expect(screen.getByText("A floating world")).toBeInTheDocument();
  });

  it("opens the create drawer and submits a new timeline", async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(<TimelineList timelines={timelines} onCreate={onCreate} />);
    await userEvent.click(screen.getByRole("button", { name: /New Timeline/ }));
    await userEvent.type(screen.getByLabelText("Name"), "Third World");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onCreate).toHaveBeenCalledWith({ name: "Third World", description: "" });
  });
});
