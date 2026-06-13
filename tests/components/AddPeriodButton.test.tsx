import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddPeriodButton } from "@/components/AddPeriodButton";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("AddPeriodButton", () => {
  it("submits a new period with name, description, and date", async () => {
    const onAddPeriod = vi.fn().mockResolvedValue(undefined);
    render(<AddPeriodButton onAddPeriod={onAddPeriod} />);
    await userEvent.click(screen.getByRole("button", { name: "+ Add Period" }));
    await userEvent.type(screen.getByLabelText("Name"), "The Long War");
    await userEvent.type(screen.getByLabelText("Date"), "Year 400");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAddPeriod).toHaveBeenCalledWith({
      name: "The Long War",
      description: "",
      date: "Year 400",
    });
  });
});
