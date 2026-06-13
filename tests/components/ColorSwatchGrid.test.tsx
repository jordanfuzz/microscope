import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ColorSwatchGrid } from "@/components/ColorSwatchGrid";

describe("ColorSwatchGrid", () => {
  it("renders a None option plus every palette color (13 radios)", () => {
    render(<ColorSwatchGrid value={null} onChange={vi.fn()} />);
    expect(screen.getAllByRole("radio")).toHaveLength(13);
    expect(screen.getByRole("radio", { name: "None" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Sky" })).toBeInTheDocument();
  });

  it("marks the selected color as checked", () => {
    render(<ColorSwatchGrid value="sky" onChange={vi.fn()} />);
    expect(screen.getByRole("radio", { name: "Sky" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "None" })).not.toBeChecked();
  });

  it("calls onChange with the key when a swatch is clicked", async () => {
    const onChange = vi.fn();
    render(<ColorSwatchGrid value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Gold" }));
    expect(onChange).toHaveBeenCalledWith("gold");
  });

  it("calls onChange with null when None is clicked", async () => {
    const onChange = vi.fn();
    render(<ColorSwatchGrid value="sky" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "None" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
