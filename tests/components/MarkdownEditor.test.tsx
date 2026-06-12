import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MarkdownEditor } from "@/components/MarkdownEditor";

describe("MarkdownEditor", () => {
  it("edits the body and saves it", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<MarkdownEditor initialBody="ALICE: Hello." onSave={onSave} />);
    const box = screen.getByRole("textbox", { name: "Scene body" });
    await userEvent.clear(box);
    await userEvent.type(box, "BOB: Goodbye.");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith("BOB: Goodbye.");
  });

  it("toggles a rendered preview", async () => {
    render(<MarkdownEditor initialBody="# Title" onSave={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));
    expect(screen.getByRole("heading", { name: "Title" })).toBeInTheDocument();
  });
});
