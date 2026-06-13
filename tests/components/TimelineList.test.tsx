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

  it("makes the whole card a link to its page, including the description", () => {
    render(<TimelineList timelines={timelines} onCreate={vi.fn()} />);
    const link = screen.getByRole("link", { name: /Aether/ });
    expect(link).toHaveAttribute("href", "/timelines/1");
    expect(link).toHaveTextContent("A floating world");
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
