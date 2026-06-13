import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SceneView } from "@/components/SceneView";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

const scene = { id: "s1", title: "The last council", body: "**ALICE:** We are undone.", color: null };

function setup(onDelete = vi.fn().mockResolvedValue(undefined)) {
  const onSaveColor = vi.fn().mockResolvedValue(undefined);
  render(
    <SceneView
      scene={scene}
      eventId="ev1"
      onSaveTitle={vi.fn().mockResolvedValue(undefined)}
      onSaveBody={vi.fn().mockResolvedValue(undefined)}
      onSaveColor={onSaveColor}
      onDelete={onDelete}
    />,
  );
  return { onDelete, onSaveColor };
}

describe("SceneView delete", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows a delete button alongside Edit script", () => {
    setup();
    expect(screen.getByRole("button", { name: "Delete scene" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit script" })).toBeInTheDocument();
  });

  it("hides the edit toggle while editing so Save is the only exit", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Edit script" }));
    expect(screen.getByRole("textbox", { name: "Scene body" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Done" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit script" })).not.toBeInTheDocument();
  });

  it("deletes after confirm and navigates to the owning event", async () => {
    const { onDelete } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Delete scene" }));
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" })); // confirm
    expect(onDelete).toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/events/ev1");
  });

  it("saves a new color chosen from the scene picker", async () => {
    const { onSaveColor } = setup();
    await userEvent.click(screen.getByRole("button", { name: /Color/ }));
    await userEvent.click(screen.getByRole("radio", { name: "Rose" }));
    expect(onSaveColor).toHaveBeenCalledWith("rose");
  });
});
