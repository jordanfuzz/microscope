import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { EventHeader } from "@/components/EventHeader";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/actions/events", () => ({ updateEvent: vi.fn().mockResolvedValue(undefined) }));

describe("EventHeader", () => {
  it("renders the current event date", () => {
    render(<EventHeader eventId="e1" name="The Betrayal" description={null} date="Year 400" />);
    expect(screen.getByText("Year 400")).toBeInTheDocument();
  });
});
