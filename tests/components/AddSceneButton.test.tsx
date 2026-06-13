import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddSceneButton } from "@/components/AddSceneButton";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("AddSceneButton", () => {
  it("adds a scene with a title and chosen color", async () => {
    const onAddScene = vi.fn().mockResolvedValue(undefined);
    render(<AddSceneButton onAddScene={onAddScene} />);
    await userEvent.click(screen.getByRole("button", { name: "+ Add Scene" }));
    await userEvent.type(screen.getByLabelText("Title"), "The last council");
    await userEvent.click(screen.getByRole("radio", { name: "Aqua" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAddScene).toHaveBeenCalledWith({ title: "The last council", color: "aqua" });
  });

  it("defaults color to None (empty string)", async () => {
    const onAddScene = vi.fn().mockResolvedValue(undefined);
    render(<AddSceneButton onAddScene={onAddScene} />);
    await userEvent.click(screen.getByRole("button", { name: "+ Add Scene" }));
    await userEvent.type(screen.getByLabelText("Title"), "Quiet scene");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAddScene).toHaveBeenCalledWith({ title: "Quiet scene", color: "" });
  });
});
