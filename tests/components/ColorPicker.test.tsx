import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ColorPicker } from "@/components/ColorPicker";

describe("ColorPicker", () => {
  it("shows the current color name on the trigger and hides the grid until opened", () => {
    render(<ColorPicker value="sky" onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Sky/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Emerald" })).not.toBeInTheDocument();
  });

  it("opens the grid, applies a selection, and closes", async () => {
    const onChange = vi.fn();
    render(<ColorPicker value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button"));
    await userEvent.click(screen.getByRole("radio", { name: "Emerald" }));
    expect(onChange).toHaveBeenCalledWith("emerald");
    expect(screen.queryByRole("radio", { name: "Emerald" })).not.toBeInTheDocument();
  });

  it("closes on Escape without selecting", async () => {
    const onChange = vi.fn();
    render(<ColorPicker value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("radio", { name: "Sky" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("radio", { name: "Sky" })).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});
