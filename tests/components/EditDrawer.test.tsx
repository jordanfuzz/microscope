import { describe, it, expect, vi } from "vitest";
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
});
