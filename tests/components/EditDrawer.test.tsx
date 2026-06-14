import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditDrawer } from "@/components/EditDrawer";

describe("EditDrawer", () => {
  it("renders fields and submits trimmed values", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <EditDrawer
        open
        title="Add Period"
        fields={[
          { name: "name", label: "Name", value: "" },
          { name: "description", label: "Description", value: "", multiline: true },
        ]}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />,
    );
    await userEvent.type(screen.getByLabelText("Name"), "The Long War");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith({ name: "The Long War", description: "" });
  });

  it("calls onClose when Cancel is clicked", async () => {
    const onClose = vi.fn();
    render(
      <EditDrawer open title="Add" fields={[{ name: "name", label: "Name", value: "" }]} onSubmit={vi.fn()} onClose={onClose} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing when closed", () => {
    const { container } = render(
      <EditDrawer open={false} title="Add" fields={[]} onSubmit={vi.fn()} onClose={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a delete button only when onDelete is provided", () => {
    const { rerender } = render(
      <EditDrawer open title="Edit" fields={[]} onSubmit={vi.fn()} onClose={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "Delete period" })).not.toBeInTheDocument();
    rerender(
      <EditDrawer
        open
        title="Edit"
        fields={[]}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
        onDelete={vi.fn()}
        deleteLabel="Delete period"
      />,
    );
    expect(screen.getByRole("button", { name: "Delete period" })).toBeInTheDocument();
  });

  it("calls onDelete (without submitting) when the delete button is clicked", async () => {
    const onDelete = vi.fn();
    const onSubmit = vi.fn();
    render(
      <EditDrawer
        open
        title="Edit"
        fields={[{ name: "name", label: "Name", value: "x" }]}
        onSubmit={onSubmit}
        onClose={vi.fn()}
        onDelete={onDelete}
        deleteLabel="Delete period"
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Delete period" }));
    expect(onDelete).toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("renders a color field and submits the chosen key", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <EditDrawer
        open
        title="New Event"
        fields={[
          { name: "name", label: "Name", value: "" },
          { name: "color", label: "Color", value: "", type: "color" },
        ]}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />,
    );
    await userEvent.type(screen.getByLabelText("Name"), "The Founding");
    await userEvent.click(screen.getByRole("radio", { name: "Gold" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith({ name: "The Founding", color: "gold" });
  });

  it("does not wrap the color grid in a <label> (would propagate hover to the None button)", () => {
    render(
      <EditDrawer
        open
        title="New Event"
        fields={[{ name: "color", label: "Color", value: "", type: "color" }]}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    // A <label> associates with its first labelable descendant (the None button),
    // and browsers propagate :hover from the label to that control — so the color
    // field must not be a <label>.
    const grid = screen.getByRole("radiogroup", { name: "Color" });
    expect(grid.closest("label")).toBeNull();
  });

  it("resets fields to their defaults each time it reopens", async () => {
    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen(true)}>reopen</button>
          <EditDrawer
            open={open}
            title="Add"
            fields={[{ name: "name", label: "Name", value: "" }]}
            onSubmit={async () => setOpen(false)}
            onClose={() => setOpen(false)}
          />
        </>
      );
    }
    render(<Harness />);
    // type into the field and submit -> drawer closes
    await userEvent.type(screen.getByLabelText("Name"), "First");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    // reopen
    await userEvent.click(screen.getByRole("button", { name: "reopen" }));
    // the field must be empty again, NOT "First"
    expect(screen.getByLabelText("Name")).toHaveValue("");
  });
});
