import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InlineEditableText } from "@/components/InlineEditableText";

describe("InlineEditableText", () => {
  it("shows the value and enters edit mode on click", async () => {
    render(<InlineEditableText value="Hello" onSave={vi.fn()} ariaLabel="Name" />);
    await userEvent.click(screen.getByText("Hello"));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Hello");
  });

  it("calls onSave with the new value on blur", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<InlineEditableText value="Hello" onSave={onSave} ariaLabel="Name" />);
    await userEvent.click(screen.getByText("Hello"));
    const input = screen.getByRole("textbox", { name: "Name" });
    await userEvent.clear(input);
    await userEvent.type(input, "World");
    await userEvent.tab();
    expect(onSave).toHaveBeenCalledWith("World");
  });

  it("does not call onSave when the value is unchanged", async () => {
    const onSave = vi.fn();
    render(<InlineEditableText value="Hello" onSave={onSave} ariaLabel="Name" />);
    await userEvent.click(screen.getByText("Hello"));
    await userEvent.tab();
    expect(onSave).not.toHaveBeenCalled();
  });
});
