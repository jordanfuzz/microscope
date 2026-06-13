# Delete Nested Objects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a confirmed delete control for every level of the Timeline → Period → Event → Scene hierarchy, each placed where the spec requires.

**Architecture:** One reusable `ConfirmDialog` modal gates every delete. The four `delete*` server actions already exist; this plan adds UI triggers, a `ConfirmDialog`, modal/danger CSS, prop threading for the period delete, navigation after each delete, and a fix to `deleteEvent`'s missing `revalidatePath`. Follows the codebase's existing patterns: client components mock-tested with vitest + Testing Library, server actions tested against a real SQLite test DB, plus one Playwright e2e flow.

**Tech Stack:** Next.js 16 (App Router), React 19, Prisma 6 / SQLite, plain CSS in `src/app/globals.css`, vitest + @testing-library/react (jsdom), Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-06-12-delete-nested-objects-design.md`

---

## File Structure

**New files**
- `src/components/ConfirmDialog.tsx` — reusable confirmation modal (the only new component).
- `tests/components/ConfirmDialog.test.tsx` — unit tests for it.
- `tests/components/TimelineHeader.test.tsx` — unit tests for timeline delete.
- `tests/components/SceneView.test.tsx` — unit tests for scene delete.

**Modified files**
- `src/app/globals.css` — modal, `.btn-danger`, `.btn-danger-ghost`, `.header-titlebar`, `.scene-actions`, `.drawer-delete` styles.
- `src/components/EditDrawer.tsx` — optional `onDelete` / `deleteLabel` props.
- `src/components/TimelineHeader.tsx` — delete button + dialog, navigate home.
- `src/components/EventHeader.tsx` — delete button + dialog, navigate to timeline; new `timelineId` prop.
- `src/components/SceneView.tsx` — delete button + dialog, navigate to event; new `eventId` / `onDelete` props.
- `src/components/PeriodCard.tsx` — delete via edit drawer + dialog; new `onDelete` prop.
- `src/components/PeriodListClient.tsx` — thread `onDelete` through.
- `src/app/timelines/[id]/page.tsx` — `onDeletePeriod` server wrapper.
- `src/app/events/[id]/page.tsx` — fetch `period.timelineId`, pass to `EventHeader`.
- `src/app/scenes/[id]/page.tsx` — `onDelete` server wrapper, pass `eventId`.
- `src/app/actions/events.ts` — `deleteEvent` revalidate fix.
- `tests/actions/events.test.ts` — assert `deleteEvent` revalidates.
- `tests/components/EventHeader.test.tsx` — pass new `timelineId` prop + delete tests.
- `tests/components/PeriodCard.test.tsx` — `onDelete` in shared actions + delete tests.
- `tests/components/EditDrawer.test.tsx` — `onDelete` button tests.
- `e2e/smoke.spec.ts` — delete-with-confirmation flow.

**Conventions (from existing tests):**
- Component tests: `vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))`, mock action modules with `vi.fn().mockResolvedValue(undefined)`.
- Run a single vitest file: `npm run test -- <path>`.
- In **Testing Library**, `getByRole("button", { name: "Delete" })` is an *exact* accessible-name match, so it will NOT match a trigger whose accessible name is `"Delete timeline"`. In **Playwright**, `getByRole` name matching is substring by default — use `{ exact: true }` there.

---

## Task 1: ConfirmDialog component + modal CSS

**Files:**
- Create: `src/components/ConfirmDialog.tsx`
- Create: `tests/components/ConfirmDialog.test.tsx`
- Modify: `src/app/globals.css`

- [ ] **Step 1: Write the failing test**

Create `tests/components/ConfirmDialog.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDialog } from "@/components/ConfirmDialog";

describe("ConfirmDialog", () => {
  it("renders nothing when closed", () => {
    const { container } = render(
      <ConfirmDialog open={false} title="Delete?" message="Sure?" onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the title and message when open", () => {
    render(
      <ConfirmDialog open title="Delete period?" message="This cannot be undone." onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.getByText("Delete period?")).toBeInTheDocument();
    expect(screen.getByText("This cannot be undone.")).toBeInTheDocument();
  });

  it("calls onConfirm when the confirm button is clicked", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(<ConfirmDialog open title="t" message="m" onConfirm={onConfirm} onCancel={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalled();
  });

  it("calls onCancel when the cancel button is clicked", async () => {
    const onCancel = vi.fn();
    render(<ConfirmDialog open title="t" message="m" onConfirm={vi.fn()} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });

  it("uses a custom confirm label when provided", () => {
    render(<ConfirmDialog open title="t" message="m" confirmLabel="Remove" onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/components/ConfirmDialog.test.tsx`
Expected: FAIL — cannot resolve `@/components/ConfirmDialog`.

- [ ] **Step 3: Write the component**

Create `src/components/ConfirmDialog.tsx`:

```tsx
"use client";

import { useTransition } from "react";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
};

export function ConfirmDialog({ open, ...rest }: ConfirmDialogProps) {
  if (!open) return null;
  return <ConfirmDialogInner {...rest} />;
}

function ConfirmDialogInner({
  title,
  message,
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
}: Omit<ConfirmDialogProps, "open">) {
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      await onConfirm();
    });
  }

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="modal-title">{title}</h2>
        <p className="modal-message">{message}</p>
        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onCancel} disabled={pending}>
            Cancel
          </button>
          <button type="button" className="btn-danger" onClick={handleConfirm} disabled={pending}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/components/ConfirmDialog.test.tsx`
Expected: PASS (5 tests).

- [ ] **Step 5: Add modal + danger button CSS**

Append to `src/app/globals.css` (the `--danger` and `--radius` variables already exist in `:root`):

```css
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.32); display: flex; align-items: center; justify-content: center; z-index: 60; padding: 24px; }
.modal { width: min(420px, 100%); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 24px; display: flex; flex-direction: column; gap: 12px; box-shadow: 0 12px 40px rgba(0,0,0,.18); }
.modal-title { margin: 0; font-size: 18px; }
.modal-message { margin: 0; color: var(--muted); line-height: 1.5; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
.btn-danger { display: inline-flex; align-items: center; gap: 6px; background: var(--danger); color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; font-size: 14px; cursor: pointer; }
.btn-danger:hover { filter: brightness(1.05); }
.btn-danger:disabled, .btn-ghost:disabled { opacity: .6; cursor: default; }
.btn-danger-ghost { display: inline-flex; align-items: center; gap: 6px; background: transparent; color: var(--danger); border: 1px solid transparent; border-radius: 8px; padding: 8px 14px; font-size: 14px; cursor: pointer; }
.btn-danger-ghost:hover { background: #fdecef; }
```

Note: `.btn-danger-ghost` is the destructive *trigger* style (timeline/event/scene); `.btn-danger` is the solid *confirm/period-drawer* style. The modal overlay's `z-index: 60` sits above the drawer's `z-index: 50` so it stacks correctly over the period edit drawer.

- [ ] **Step 6: Commit**

```bash
git add src/components/ConfirmDialog.tsx tests/components/ConfirmDialog.test.tsx src/app/globals.css
git commit -m "feat: reusable ConfirmDialog modal + danger button styles"
```

---

## Task 2: Fix deleteEvent revalidation

**Files:**
- Modify: `src/app/actions/events.ts:81-83`
- Modify: `tests/actions/events.test.ts`

- [ ] **Step 1: Write the failing test**

In `tests/actions/events.test.ts`, add an import for the mocked `revalidatePath` at the top (after the existing `vi.mock("next/cache", ...)` line is fine — keep that mock):

```ts
import { revalidatePath } from "next/cache";
```

Add a module-scoped `timelineId` and capture it in `beforeEach`. Replace the existing `beforeEach` block with:

```ts
let periodId: string;
let timelineId: string;

beforeEach(async () => {
  await resetDb();
  const t = await createTimeline({ name: "T" });
  const p = await createPeriod({ timelineId: t.id, name: "P" });
  periodId = p.id;
  timelineId = t.id;
});
```

Add this test inside the `describe("event actions", ...)` block:

```ts
it("revalidates the owning timeline page when an event is deleted", async () => {
  const a = await createEvent({ periodId, name: "A" });
  vi.mocked(revalidatePath).mockClear();
  await deleteEvent(a.id);
  expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith(`/timelines/${timelineId}`);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/actions/events.test.ts`
Expected: FAIL — `revalidatePath` not called with the timeline path (current `deleteEvent` calls nothing).

- [ ] **Step 3: Fix the action**

In `src/app/actions/events.ts`, replace the `deleteEvent` function:

```ts
export async function deleteEvent(id: string) {
  const event = await prisma.event.delete({ where: { id } });
  const timelineId = await timelineIdForPeriod(event.periodId);
  revalidatePath(`/timelines/${timelineId}`);
  revalidatePath(`/events/${id}`);
}
```

(The owning `period` still exists after the event is deleted, so `timelineIdForPeriod` resolves correctly.)

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/actions/events.test.ts`
Expected: PASS (including the existing "updates and deletes" test).

- [ ] **Step 5: Commit**

```bash
git add src/app/actions/events.ts tests/actions/events.test.ts
git commit -m "fix: revalidate timeline + event pages on deleteEvent"
```

---

## Task 3: EditDrawer optional delete button

**Files:**
- Modify: `src/components/EditDrawer.tsx`
- Modify: `tests/components/EditDrawer.test.tsx`
- Modify: `src/app/globals.css`

- [ ] **Step 1: Write the failing tests**

Add to `tests/components/EditDrawer.test.tsx` inside the `describe("EditDrawer", ...)` block:

```tsx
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test -- tests/components/EditDrawer.test.tsx`
Expected: FAIL — no "Delete period" button rendered.

- [ ] **Step 3: Add the props and button**

In `src/components/EditDrawer.tsx`, add to the `EditDrawerProps` type:

```ts
  submitLabel?: string;
  onDelete?: () => void;
  deleteLabel?: string;
```

Update the `EditDrawerInner` destructuring:

```tsx
function EditDrawerInner({
  title,
  fields,
  onSubmit,
  onClose,
  submitLabel = "Save",
  onDelete,
  deleteLabel = "Delete",
}: Omit<EditDrawerProps, "open">) {
```

Replace the `.drawer-actions` block with:

```tsx
        <div className="drawer-actions">
          {onDelete && (
            <button type="button" className="btn-danger drawer-delete" onClick={onDelete}>
              {deleteLabel}
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={pending}>
            {submitLabel}
          </button>
        </div>
```

- [ ] **Step 4: Add CSS to left-align the delete button**

Append to `src/app/globals.css`:

```css
.drawer-delete { margin-right: auto; }
```

(`.drawer-actions` is `justify-content: flex-end`; `margin-right: auto` on the delete button pushes Cancel/Save to the right.)

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm run test -- tests/components/EditDrawer.test.tsx`
Expected: PASS (including the 4 existing tests).

- [ ] **Step 6: Commit**

```bash
git add src/components/EditDrawer.tsx tests/components/EditDrawer.test.tsx src/app/globals.css
git commit -m "feat: optional delete button in EditDrawer"
```

---

## Task 4: Timeline delete in TimelineHeader

**Files:**
- Modify: `src/components/TimelineHeader.tsx`
- Create: `tests/components/TimelineHeader.test.tsx`
- Modify: `src/app/globals.css`

- [ ] **Step 1: Write the failing tests**

Create `tests/components/TimelineHeader.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TimelineHeader } from "@/components/TimelineHeader";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock("@/app/actions/timelines", () => ({
  updateTimeline: vi.fn().mockResolvedValue(undefined),
  deleteTimeline: vi.fn().mockResolvedValue(undefined),
}));
import { deleteTimeline } from "@/app/actions/timelines";

describe("TimelineHeader delete", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows a delete button", () => {
    render(<TimelineHeader timelineId="t1" name="Doomed" description={null} />);
    expect(screen.getByRole("button", { name: "Delete timeline" })).toBeInTheDocument();
  });

  it("does not delete until confirmed, then deletes and navigates home", async () => {
    render(<TimelineHeader timelineId="t1" name="Doomed" description={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete timeline" }));
    expect(deleteTimeline).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" })); // confirm button (exact name)
    expect(deleteTimeline).toHaveBeenCalledWith("t1");
    expect(push).toHaveBeenCalledWith("/");
  });

  it("cancel closes the dialog without deleting", async () => {
    render(<TimelineHeader timelineId="t1" name="Doomed" description={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete timeline" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(deleteTimeline).not.toHaveBeenCalled();
    expect(screen.queryByText("Delete timeline?")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test -- tests/components/TimelineHeader.test.tsx`
Expected: FAIL — no "Delete timeline" button.

- [ ] **Step 3: Update TimelineHeader**

Replace `src/components/TimelineHeader.tsx` with:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { InlineEditableText } from "./InlineEditableText";
import { ConfirmDialog } from "./ConfirmDialog";
import { updateTimeline, deleteTimeline } from "@/app/actions/timelines";

export function TimelineHeader({
  timelineId,
  name,
  description,
}: {
  timelineId: string;
  name: string;
  description: string | null;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  return (
    <header className="timeline-header">
      <div className="header-titlebar">
        <InlineEditableText
          as="h1"
          ariaLabel="Timeline name"
          value={name}
          onSave={async (next) => {
            await updateTimeline(timelineId, { name: next });
            router.refresh();
          }}
        />
        <button
          type="button"
          className="btn-danger-ghost"
          aria-label="Delete timeline"
          onClick={() => setConfirming(true)}
        >
          Delete
        </button>
      </div>
      <InlineEditableText
        ariaLabel="Timeline description"
        value={description ?? ""}
        placeholder="Add a description…"
        onSave={async (next) => {
          await updateTimeline(timelineId, { description: next });
          router.refresh();
        }}
      />
      <ConfirmDialog
        open={confirming}
        title="Delete timeline?"
        message={`Delete “${name}”? This permanently deletes the timeline and everything inside it. This can't be undone.`}
        onConfirm={async () => {
          await deleteTimeline(timelineId);
          router.push("/");
        }}
        onCancel={() => setConfirming(false)}
      />
    </header>
  );
}
```

- [ ] **Step 4: Add titlebar CSS**

Append to `src/app/globals.css`:

```css
.header-titlebar { display: flex; align-items: baseline; gap: 12px; }
.header-titlebar > :first-child { flex: 1; }
```

(The `<h1>` takes the remaining width so the delete button floats to the right of the title.)

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm run test -- tests/components/TimelineHeader.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 6: Commit**

```bash
git add src/components/TimelineHeader.tsx tests/components/TimelineHeader.test.tsx src/app/globals.css
git commit -m "feat: delete a timeline from the timeline page"
```

---

## Task 5: Event delete in EventHeader

**Files:**
- Modify: `src/components/EventHeader.tsx`
- Modify: `src/app/events/[id]/page.tsx`
- Modify: `tests/components/EventHeader.test.tsx`

- [ ] **Step 1: Write the failing tests**

Replace `tests/components/EventHeader.test.tsx` with:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EventHeader } from "@/components/EventHeader";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock("@/app/actions/events", () => ({
  updateEvent: vi.fn().mockResolvedValue(undefined),
  deleteEvent: vi.fn().mockResolvedValue(undefined),
}));
import { deleteEvent } from "@/app/actions/events";

describe("EventHeader", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders the current event date", () => {
    render(<EventHeader eventId="e1" timelineId="t1" name="The Betrayal" description={null} date="Year 400" />);
    expect(screen.getByText("Year 400")).toBeInTheDocument();
  });

  it("shows a delete button", () => {
    render(<EventHeader eventId="e1" timelineId="t1" name="The Betrayal" description={null} date={null} />);
    expect(screen.getByRole("button", { name: "Delete event" })).toBeInTheDocument();
  });

  it("deletes after confirm and navigates to the owning timeline", async () => {
    render(<EventHeader eventId="e1" timelineId="t1" name="The Betrayal" description={null} date={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete event" }));
    expect(deleteEvent).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" })); // confirm
    expect(deleteEvent).toHaveBeenCalledWith("e1");
    expect(push).toHaveBeenCalledWith("/timelines/t1");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test -- tests/components/EventHeader.test.tsx`
Expected: FAIL — no "Delete event" button.

- [ ] **Step 3: Update EventHeader**

Replace `src/components/EventHeader.tsx` with:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { InlineEditableText } from "./InlineEditableText";
import { ConfirmDialog } from "./ConfirmDialog";
import { updateEvent, deleteEvent } from "@/app/actions/events";

export function EventHeader({
  eventId,
  timelineId,
  name,
  description,
  date,
}: {
  eventId: string;
  timelineId: string;
  name: string;
  description: string | null;
  date: string | null;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  return (
    <header className="timeline-header">
      <div className="header-titlebar">
        <InlineEditableText
          as="h1"
          ariaLabel="Event name"
          value={name}
          onSave={async (next) => {
            await updateEvent(eventId, { name: next });
            router.refresh();
          }}
        />
        <button
          type="button"
          className="btn-danger-ghost"
          aria-label="Delete event"
          onClick={() => setConfirming(true)}
        >
          Delete
        </button>
      </div>
      <InlineEditableText
        ariaLabel="Event description"
        value={description ?? ""}
        placeholder="Add a description…"
        onSave={async (next) => {
          await updateEvent(eventId, { description: next });
          router.refresh();
        }}
      />
      <InlineEditableText
        ariaLabel="Event date"
        value={date ?? ""}
        placeholder="Add a date…"
        onSave={async (next) => {
          await updateEvent(eventId, { date: next });
          router.refresh();
        }}
      />
      <ConfirmDialog
        open={confirming}
        title="Delete event?"
        message={`Delete “${name}”? This permanently deletes the event and everything inside it. This can't be undone.`}
        onConfirm={async () => {
          await deleteEvent(eventId);
          router.push(`/timelines/${timelineId}`);
        }}
        onCancel={() => setConfirming(false)}
      />
    </header>
  );
}
```

- [ ] **Step 4: Pass timelineId from the event page**

In `src/app/events/[id]/page.tsx`, extend the Prisma query to include the owning timeline id:

```ts
  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      scenes: { orderBy: { position: "asc" }, select: { id: true, title: true } },
      period: { select: { timelineId: true } },
    },
  });
```

Update the `EventHeader` usage:

```tsx
      <EventHeader
        eventId={id}
        timelineId={event.period.timelineId}
        name={event.name}
        description={event.description}
        date={event.date}
      />
```

- [ ] **Step 5: Run tests + typecheck to verify**

Run: `npm run test -- tests/components/EventHeader.test.tsx`
Expected: PASS (4 tests).

Run: `npx tsc --noEmit`
Expected: no errors (confirms the page passes the new required `timelineId` prop).

- [ ] **Step 6: Commit**

```bash
git add src/components/EventHeader.tsx "src/app/events/[id]/page.tsx" tests/components/EventHeader.test.tsx
git commit -m "feat: delete an event from the event page"
```

---

## Task 6: Scene delete in SceneView

**Files:**
- Modify: `src/components/SceneView.tsx`
- Modify: `src/app/scenes/[id]/page.tsx`
- Create: `tests/components/SceneView.test.tsx`
- Modify: `src/app/globals.css`

- [ ] **Step 1: Write the failing tests**

Create `tests/components/SceneView.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SceneView } from "@/components/SceneView";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

const scene = { id: "s1", title: "The last council", body: "**ALICE:** We are undone." };

function setup(onDelete = vi.fn().mockResolvedValue(undefined)) {
  render(
    <SceneView
      scene={scene}
      eventId="ev1"
      onSaveTitle={vi.fn().mockResolvedValue(undefined)}
      onSaveBody={vi.fn().mockResolvedValue(undefined)}
      onDelete={onDelete}
    />,
  );
  return onDelete;
}

describe("SceneView delete", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows a delete button alongside Edit script", () => {
    setup();
    expect(screen.getByRole("button", { name: "Delete scene" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit script" })).toBeInTheDocument();
  });

  it("deletes after confirm and navigates to the owning event", async () => {
    const onDelete = setup();
    await userEvent.click(screen.getByRole("button", { name: "Delete scene" }));
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" })); // confirm
    expect(onDelete).toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/events/ev1");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test -- tests/components/SceneView.test.tsx`
Expected: FAIL — `SceneView` does not accept `eventId`/`onDelete` and renders no "Delete scene" button.

- [ ] **Step 3: Update SceneView**

Replace `src/components/SceneView.tsx` with:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { InlineEditableText } from "./InlineEditableText";
import { MarkdownEditor } from "./MarkdownEditor";
import { ConfirmDialog } from "./ConfirmDialog";

export function SceneView({
  scene,
  eventId,
  onSaveTitle,
  onSaveBody,
  onDelete,
}: {
  scene: { id: string; title: string; body: string };
  eventId: string;
  onSaveTitle: (title: string) => Promise<void>;
  onSaveBody: (body: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();

  return (
    <article className="scene">
      <div className="scene-titlebar">
        <InlineEditableText
          as="h1"
          ariaLabel="Scene title"
          value={scene.title}
          onSave={async (t) => {
            await onSaveTitle(t);
            router.refresh();
          }}
        />
        <div className="scene-actions">
          <button
            type="button"
            className="btn-danger-ghost"
            aria-label="Delete scene"
            onClick={() => setConfirming(true)}
          >
            Delete
          </button>
          <button className="btn-ghost" onClick={() => setEditing((v) => !v)}>
            {editing ? "Done" : "Edit script"}
          </button>
        </div>
      </div>

      {editing ? (
        <MarkdownEditor
          initialBody={scene.body}
          onSave={async (b) => {
            await onSaveBody(b);
            setEditing(false);
            router.refresh();
          }}
        />
      ) : (
        <div className="scene-body">
          {scene.body.trim() ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{scene.body}</ReactMarkdown>
          ) : (
            <p className="muted">This scene is empty. Click &ldquo;Edit script&rdquo; to write it.</p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        title="Delete scene?"
        message="Delete this scene? This can't be undone."
        onConfirm={async () => {
          await onDelete();
          router.push(`/events/${eventId}`);
        }}
        onCancel={() => setConfirming(false)}
      />
    </article>
  );
}
```

- [ ] **Step 4: Wire the scene page**

Replace `src/app/scenes/[id]/page.tsx` with:

```tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { breadcrumbsForScene } from "@/lib/breadcrumbs";
import { SceneView } from "@/components/SceneView";
import { updateScene, deleteScene } from "@/app/actions/scenes";

export default async function ScenePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scene = await prisma.scene.findUnique({ where: { id } });
  if (!scene) notFound();

  const trail = await breadcrumbsForScene(id);

  async function onSaveTitle(title: string) {
    "use server";
    await updateScene(id, { title });
  }
  async function onSaveBody(body: string) {
    "use server";
    await updateScene(id, { body });
  }
  async function onDelete() {
    "use server";
    await deleteScene(id);
  }

  return (
    <div>
      <Breadcrumbs trail={trail} />
      <SceneView
        scene={{ id: scene.id, title: scene.title, body: scene.body }}
        eventId={scene.eventId}
        onSaveTitle={onSaveTitle}
        onSaveBody={onSaveBody}
        onDelete={onDelete}
      />
    </div>
  );
}
```

(`deleteScene` already revalidates `/events/{eventId}`, so the event page is fresh when we land on it.)

- [ ] **Step 5: Add scene-actions CSS**

Append to `src/app/globals.css`:

```css
.scene-actions { display: flex; align-items: center; gap: 8px; }
```

(`.scene-titlebar` is `justify-content: space-between`; wrapping the two buttons keeps the title on the left and the Delete + Edit script pair on the right, with Delete to the left of Edit script.)

- [ ] **Step 6: Run tests + typecheck to verify they pass**

Run: `npm run test -- tests/components/SceneView.test.tsx`
Expected: PASS (2 tests).

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add src/components/SceneView.tsx "src/app/scenes/[id]/page.tsx" tests/components/SceneView.test.tsx src/app/globals.css
git commit -m "feat: delete a scene from the scene page"
```

---

## Task 7: Period delete (drawer + prop threading)

**Files:**
- Modify: `src/components/PeriodCard.tsx`
- Modify: `src/components/PeriodListClient.tsx`
- Modify: `src/app/timelines/[id]/page.tsx`
- Modify: `tests/components/PeriodCard.test.tsx`

- [ ] **Step 1: Write the failing tests**

In `tests/components/PeriodCard.test.tsx`, add `onDelete` to the shared `actions` object so the existing `{...actions}` spreads include it:

```ts
const actions = {
  onUpdate: vi.fn().mockResolvedValue(undefined),
  onAddEvent: vi.fn().mockResolvedValue(undefined),
  onDelete: vi.fn().mockResolvedValue(undefined),
};
```

Add these tests inside the `describe("PeriodCard", ...)` block:

```tsx
it("offers delete inside the edit drawer", async () => {
  render(<PeriodCard period={period} {...actions} />);
  await userEvent.click(screen.getByRole("button", { name: "Edit period" }));
  expect(screen.getByRole("button", { name: "Delete period" })).toBeInTheDocument();
});

it("deletes the period after confirmation", async () => {
  const onDelete = vi.fn().mockResolvedValue(undefined);
  render(<PeriodCard period={period} onUpdate={vi.fn()} onAddEvent={vi.fn()} onDelete={onDelete} />);
  await userEvent.click(screen.getByRole("button", { name: "Edit period" }));
  await userEvent.click(screen.getByRole("button", { name: "Delete period" }));
  expect(onDelete).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Delete" })); // confirm button (exact name)
  expect(onDelete).toHaveBeenCalledWith("p1");
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test -- tests/components/PeriodCard.test.tsx`
Expected: FAIL — no "Delete period" button in the drawer.

- [ ] **Step 3: Update PeriodCard**

In `src/components/PeriodCard.tsx`:

Add the import near the other component imports:

```tsx
import { ConfirmDialog } from "./ConfirmDialog";
```

Add `onDelete` to the props type and destructuring:

```tsx
export function PeriodCard({
  period,
  onUpdate,
  onAddEvent,
  onDelete,
}: {
  period: PeriodWithEvents;
  onUpdate: (id: string, input: { name?: string; description?: string; date?: string }) => Promise<void>;
  onAddEvent: (periodId: string, input: { name: string; description: string; date: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
```

Add the confirm state alongside the other `useState` calls:

```tsx
  const [confirming, setConfirming] = useState(false);
```

Add `onDelete` + `deleteLabel` to the **edit** `EditDrawer` (the one with `title="Edit Period"`):

```tsx
        <EditDrawer
          open={editing}
          title="Edit Period"
          fields={[
            { name: "name", label: "Name", value: period.name },
            { name: "description", label: "Description", value: period.description ?? "", multiline: true },
            { name: "date", label: "Date", value: period.date ?? "", placeholder: "e.g. 1242 IC" },
          ]}
          onSubmit={async (v) => {
            await onUpdate(period.id, { name: v.name, description: v.description, date: v.date });
            setEditing(false);
            router.refresh();
          }}
          onClose={() => setEditing(false)}
          onDelete={() => setConfirming(true)}
          deleteLabel="Delete period"
        />
```

Add the `ConfirmDialog` inside the existing `stopPropagation` wrapper `<div>` (the one that also wraps the drawers), after the add-event `EditDrawer`:

```tsx
        <ConfirmDialog
          open={confirming}
          title="Delete period?"
          message={`Delete “${period.name}”? This permanently deletes the period and everything inside it. This can't be undone.`}
          onConfirm={async () => {
            await onDelete(period.id);
            setConfirming(false);
            setEditing(false);
            router.refresh();
          }}
          onCancel={() => setConfirming(false)}
        />
```

- [ ] **Step 4: Thread onDelete through PeriodListClient**

In `src/components/PeriodListClient.tsx`, add `onDelete` to the props type and destructuring:

```tsx
export function PeriodListClient({
  periods,
  onUpdate,
  onAddEvent,
  onMove,
  onDelete,
}: {
  periods: PeriodWithEvents[];
  onUpdate: (id: string, input: { name?: string; description?: string; date?: string }) => Promise<void>;
  onAddEvent: (periodId: string, input: { name: string; description: string; date: string }) => Promise<void>;
  onMove: (id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
```

Pass it to `PeriodCard`:

```tsx
            <PeriodCard period={p} onUpdate={onUpdate} onAddEvent={onAddEvent} onDelete={onDelete} />
```

- [ ] **Step 5: Add the server wrapper on the timeline page**

In `src/app/timelines/[id]/page.tsx`, add `deletePeriod` to the periods import:

```ts
import { createPeriod, updatePeriod, movePeriod, deletePeriod } from "@/app/actions/periods";
```

Add the wrapper alongside the other `"use server"` functions:

```ts
  async function onDeletePeriod(periodId: string) {
    "use server";
    await deletePeriod(periodId);
  }
```

Pass it to `PeriodListClient`:

```tsx
      <PeriodListClient
        periods={timeline.periods.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          date: p.date,
          events: p.events.map((e) => ({ id: e.id, name: e.name, description: e.description, date: e.date })),
        }))}
        onUpdate={onUpdatePeriod}
        onAddEvent={onAddEvent}
        onMove={onMovePeriod}
        onDelete={onDeletePeriod}
      />
```

(`deletePeriod` already revalidates `/timelines/{timelineId}`; `PeriodCard` also calls `router.refresh()` so the list updates in place.)

- [ ] **Step 6: Run tests + typecheck to verify they pass**

Run: `npm run test -- tests/components/PeriodCard.test.tsx`
Expected: PASS (all existing tests + 2 new).

Run: `npx tsc --noEmit`
Expected: no errors (confirms `PeriodListClient` and the timeline page satisfy the new required `onDelete` prop).

- [ ] **Step 7: Commit**

```bash
git add src/components/PeriodCard.tsx src/components/PeriodListClient.tsx "src/app/timelines/[id]/page.tsx" tests/components/PeriodCard.test.tsx
git commit -m "feat: delete a period from its edit drawer"
```

---

## Task 8: End-to-end delete-with-confirmation flow

**Files:**
- Modify: `e2e/smoke.spec.ts`

- [ ] **Step 1: Add the e2e test**

Append to `e2e/smoke.spec.ts` (after the existing test):

```ts
test("delete a timeline: cancel keeps it, confirm removes it", async ({ page }) => {
  const name = `Doomed World ${Date.now()}`;

  await page.goto("/");
  await page.getByRole("button", { name: "+ New Timeline" }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Save" }).click();

  await page.getByRole("link", { name }).last().click();
  await page.waitForURL(/\/timelines\//);
  await expect(page.getByRole("heading", { name })).toBeVisible();

  // Cancel must NOT delete.
  await page.getByRole("button", { name: "Delete timeline" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();

  // Confirm deletes and returns to the home list.
  await page.getByRole("button", { name: "Delete timeline" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.waitForURL("**/");
  await expect(page.getByRole("link", { name })).toHaveCount(0);
});
```

(The trigger's accessible name is "Delete timeline"; `{ exact: true }` makes Playwright match only the modal's "Delete" confirm button. The `Date.now()` suffix keeps the name unique so the `toHaveCount(0)` assertion is reliable across repeated runs.)

- [ ] **Step 2: Run the e2e suite to verify it passes**

Run: `npm run test:e2e`
Expected: PASS — both the original smoke test and the new delete test.

- [ ] **Step 3: Commit**

```bash
git add e2e/smoke.spec.ts
git commit -m "test: e2e delete-with-confirmation flow"
```

---

## Final verification

- [ ] **Run the full unit suite:** `npm run test` — Expected: all green.
- [ ] **Typecheck:** `npx tsc --noEmit` — Expected: no errors.
- [ ] **Lint:** `npm run lint` — Expected: no errors.
- [ ] **Run e2e:** `npm run test:e2e` — Expected: all green.
- [ ] **Manual smoke (optional):** `npm run dev`, then delete one of each level and confirm: timeline → returns to home; period → list updates in place; event → returns to its timeline; scene → returns to its event. Verify Cancel never deletes.

---

## Self-Review (completed during planning)

- **Spec coverage:** ConfirmDialog (Task 1); generic cascade copy per level (Tasks 4–7); timeline placement (Task 4); period in drawer next to Cancel/Save (Tasks 3 + 7); event placement (Task 5); scene placement left of Edit script (Task 6); deleteEvent revalidate fix (Task 2); event page timelineId fetch (Task 5); post-delete navigation per level (Tasks 4–7); e2e (Task 8). All spec sections map to a task.
- **Placeholder scan:** none — every code/test step contains complete content.
- **Type consistency:** `ConfirmDialog` props (`open/title/message/confirmLabel/onConfirm/onCancel`), `EditDrawer` (`onDelete`/`deleteLabel`), `PeriodCard`/`PeriodListClient` (`onDelete: (id: string) => Promise<void>`), `EventHeader` (`timelineId`), and `SceneView` (`eventId`/`onDelete`) are used identically across producing and consuming tasks. Delete-trigger accessible names ("Delete timeline/event/scene/period") are distinct from the confirm button's exact name ("Delete"), which the tests rely on.
