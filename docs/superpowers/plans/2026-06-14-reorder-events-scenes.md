# Reordering Events and Scenes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add drag-and-drop reordering for events within a period (vertical list with a handle, like periods) and for scenes within an event (whole-card drag in the existing grid).

**Architecture:** The backend is already complete — `moveEvent` and `moveScene` server actions exist and are tested, and the schema stores a `position Float`. This plan is pure frontend wiring. We generalize the existing `SortableList` component with a `strategy` prop (`"vertical"` | `"grid"`) plus a handle-less `SortableCard`, reuse `SortableList`/`SortableRow` for events inside `PeriodCard`, and add a `SceneListClient` for the scene grid. Server-action wrappers are threaded from each page down to the client components.

**Tech Stack:** Next.js 16 (App Router, server components + server actions), React 19, @dnd-kit/core + @dnd-kit/sortable, Prisma 6 (SQLite), Vitest + Testing Library.

**Reference (read before starting):** `docs/superpowers/specs/2026-06-14-reorder-events-scenes-design.md`

---

## File Structure

- **Modify** `src/components/SortableList.tsx` — add `strategy` prop to `SortableList`; add `SortableCard` (handle-less whole-element draggable).
- **Create** `src/components/SceneListClient.tsx` — client wrapper rendering the scene grid as a `strategy="grid"` sortable.
- **Modify** `src/components/PeriodCard.tsx` — wrap the event list in `SortableList`/`SortableRow`; add `onMoveEvent` prop.
- **Modify** `src/components/PeriodListClient.tsx` — add `onMoveEvent` prop and pass it to `PeriodCard`.
- **Modify** `src/app/timelines/[id]/page.tsx` — add an `onMoveEvent` server action and pass it down.
- **Modify** `src/app/events/[id]/page.tsx` — add an `onMoveScene` server action; render `SceneListClient` instead of the inline scene grid.
- **Modify** `src/app/globals.css` — add `.sortable-card` cursor/touch styling.
- **Modify** `tests/components/SortableList.test.tsx` — add a `SortableCard` render test.
- **Create** `tests/components/SceneListClient.test.tsx` — render-order/link test.
- **Modify** `tests/components/PeriodCard.test.tsx` — add `onMoveEvent` to props; add a drag-handle test.

No changes to `src/lib/ordering.ts`, the move server actions, the Prisma schema, or the action tests — those are already done.

---

## Task 1: Generalize `SortableList` with a `strategy` prop and add `SortableCard`

**Files:**
- Modify: `src/components/SortableList.tsx`
- Test: `tests/components/SortableList.test.tsx`

- [ ] **Step 1: Write the failing test**

Append this `describe` block to `tests/components/SortableList.test.tsx` (keep the existing `neighborsAfterMove` block above it, and add the new imports at the top of the file):

```tsx
import { render, screen } from "@testing-library/react";
import { SortableList, SortableCard } from "@/components/SortableList";

describe("SortableCard", () => {
  it("renders its child as a whole-card draggable with no separate handle", () => {
    render(
      <SortableList ids={["a"]} onMove={() => {}} strategy="grid">
        <SortableCard id="a">
          <span>card body</span>
        </SortableCard>
      </SortableList>,
    );
    expect(screen.getByText("card body")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Drag to reorder" })).not.toBeInTheDocument();
  });
});
```

Note: the existing test file's first line is `import { describe, it, expect } from "vitest";` — leave it; just add the two new import lines below it.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- SortableList`
Expected: FAIL — `SortableCard` is not exported (and `strategy` is not a known prop).

- [ ] **Step 3: Implement the changes**

Replace the entire contents of `src/components/SortableList.tsx` with:

```tsx
"use client";

import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

/**
 * Given the current id order, the dragged id, and its target index,
 * return the ids that will sit immediately before and after it.
 */
export function neighborsAfterMove(
  ids: string[],
  movedId: string,
  targetIndex: number,
): { beforeId: string | null; afterId: string | null } {
  const without = ids.filter((id) => id !== movedId);
  const beforeId = targetIndex > 0 ? without[targetIndex - 1] : null;
  const afterId = targetIndex < without.length ? without[targetIndex] : null;
  return { beforeId, afterId };
}

export function SortableRow({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      className="sortable-row"
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button className="drag-handle" aria-label="Drag to reorder" {...attributes} {...listeners}>
        ⠿
      </button>
      {children}
    </div>
  );
}

/**
 * Whole-element draggable for grid layouts: the entire card is the drag
 * surface (no handle). A sub-threshold click still reaches inner links,
 * because the shared PointerSensor only activates after a 4px drag.
 */
export function SortableCard({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      className="sortable-card"
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
    >
      {children}
    </div>
  );
}

export function SortableList({
  ids,
  onMove,
  strategy = "vertical",
  children,
}: {
  ids: string[];
  onMove: (movedId: string, neighbors: { beforeId: string | null; afterId: string | null }) => void | Promise<void>;
  strategy?: "vertical" | "grid";
  children: React.ReactNode;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const sortingStrategy = strategy === "grid" ? rectSortingStrategy : verticalListSortingStrategy;

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const targetIndex = ids.indexOf(over.id as string);
    onMove(active.id as string, neighborsAfterMove(ids, active.id as string, targetIndex));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={ids} strategy={sortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- SortableList`
Expected: PASS — both the `neighborsAfterMove` and `SortableCard` describe blocks pass.

- [ ] **Step 5: Commit**

```bash
git add src/components/SortableList.tsx tests/components/SortableList.test.tsx
git commit -m "feat: add grid strategy and handle-less SortableCard to SortableList"
```

---

## Task 2: Create `SceneListClient`

**Files:**
- Create: `src/components/SceneListClient.tsx`
- Test: `tests/components/SceneListClient.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `tests/components/SceneListClient.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SceneListClient } from "@/components/SceneListClient";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const scenes = [
  { id: "s1", title: "Opening", color: null },
  { id: "s2", title: "Climax", color: null },
];

describe("SceneListClient", () => {
  it("renders scenes in order as links to their scene pages", () => {
    render(<SceneListClient scenes={scenes} onMove={vi.fn()} />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/scenes/s1", "/scenes/s2"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- SceneListClient`
Expected: FAIL — `SceneListClient` module does not exist.

- [ ] **Step 3: Implement the component**

Create `src/components/SceneListClient.tsx`:

```tsx
"use client";

import { useRouter } from "next/navigation";
import { SortableList, SortableCard } from "./SortableList";
import { SceneCard } from "./SceneCard";

export function SceneListClient({
  scenes,
  onMove,
}: {
  scenes: { id: string; title: string; color: string | null }[];
  onMove: (id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>;
}) {
  const router = useRouter();
  const ids = scenes.map((s) => s.id);

  return (
    <ul className="card-grid">
      <SortableList
        ids={ids}
        strategy="grid"
        onMove={async (id, neighbors) => {
          await onMove(id, neighbors);
          router.refresh();
        }}
      >
        {scenes.map((s) => (
          <SortableCard key={s.id} id={s.id}>
            <SceneCard scene={s} />
          </SortableCard>
        ))}
      </SortableList>
    </ul>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- SceneListClient`
Expected: PASS — both links render in order with correct hrefs.

- [ ] **Step 5: Commit**

```bash
git add src/components/SceneListClient.tsx tests/components/SceneListClient.test.tsx
git commit -m "feat: add SceneListClient for grid drag-and-drop reordering"
```

---

## Task 3: Wire event reordering into `PeriodCard` (and pass through `PeriodListClient`)

**Files:**
- Modify: `src/components/PeriodCard.tsx`
- Modify: `src/components/PeriodListClient.tsx`
- Test: `tests/components/PeriodCard.test.tsx`

- [ ] **Step 1: Update the existing test props and write the failing test**

In `tests/components/PeriodCard.test.tsx`:

1. Add `onMoveEvent` to the shared `actions` object so it reads:

```tsx
const actions = {
  onUpdate: vi.fn().mockResolvedValue(undefined),
  onAddEvent: vi.fn().mockResolvedValue(undefined),
  onDelete: vi.fn().mockResolvedValue(undefined),
  onMoveEvent: vi.fn().mockResolvedValue(undefined),
};
```

2. Add `onMoveEvent={vi.fn()}` to each of the four `render` calls that pass props explicitly (the ones that do **not** use `{...actions}`):
   - the "opens the edit drawer..." test: `render(<PeriodCard period={period} onUpdate={onUpdate} onAddEvent={vi.fn()} onDelete={vi.fn()} onMoveEvent={vi.fn()} />);`
   - the "adds an event with a date..." test: `render(<PeriodCard period={period} onUpdate={vi.fn()} onAddEvent={onAddEvent} onDelete={vi.fn()} onMoveEvent={vi.fn()} />);`
   - the "adds an event with a chosen color" test: `render(<PeriodCard period={period} onUpdate={vi.fn()} onAddEvent={onAddEvent} onDelete={vi.fn()} onMoveEvent={vi.fn()} />);`
   - the "deletes the period after confirmation" test: `render(<PeriodCard period={period} onUpdate={vi.fn()} onAddEvent={vi.fn()} onDelete={onDelete} onMoveEvent={vi.fn()} />);`

3. Add this new test inside the `describe("PeriodCard", ...)` block:

```tsx
it("shows a drag handle for each event when expanded", async () => {
  render(<PeriodCard period={period} {...actions} />);
  await userEvent.click(screen.getByText("The Long War")); // expand
  expect(screen.getAllByRole("button", { name: "Drag to reorder" })).toHaveLength(2);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- PeriodCard`
Expected: FAIL — the new test fails with "Unable to find role button with name Drag to reorder" (events are not yet wrapped in `SortableRow`).

- [ ] **Step 3: Implement the `PeriodCard` change**

In `src/components/PeriodCard.tsx`:

1. Add the import (below the existing `EventCard` import):

```tsx
import { SortableList, SortableRow } from "./SortableList";
```

2. Add `onMoveEvent` to the `PeriodCard` props type and destructuring. The props block becomes:

```tsx
export function PeriodCard({
  period,
  onUpdate,
  onAddEvent,
  onDelete,
  onMoveEvent,
}: {
  period: PeriodWithEvents;
  onUpdate: (id: string, input: { name?: string; description?: string; date?: string }) => Promise<void>;
  onAddEvent: (
    periodId: string,
    input: { name: string; description: string; date: string; color: string },
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onMoveEvent: (id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>;
}) {
```

3. Replace the expanded event list block:

```tsx
      {expanded && (
        <div className="period-events" onClick={(e) => e.stopPropagation()}>
          <ul className="event-list">
            {period.events.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </ul>
          <button className="btn-ghost" onClick={() => setAdding(true)}>
            + Add Event
          </button>
        </div>
      )}
```

with:

```tsx
      {expanded && (
        <div className="period-events" onClick={(e) => e.stopPropagation()}>
          <ul className="event-list">
            <SortableList
              ids={period.events.map((e) => e.id)}
              onMove={async (id, neighbors) => {
                await onMoveEvent(id, neighbors);
                router.refresh();
              }}
            >
              {period.events.map((e) => (
                <SortableRow key={e.id} id={e.id}>
                  <EventCard event={e} />
                </SortableRow>
              ))}
            </SortableList>
          </ul>
          <button className="btn-ghost" onClick={() => setAdding(true)}>
            + Add Event
          </button>
        </div>
      )}
```

(`router` is already defined in this component via `useRouter()`.)

- [ ] **Step 4: Update `PeriodListClient` to pass `onMoveEvent`**

In `src/components/PeriodListClient.tsx`:

1. Add `onMoveEvent` to the props type and destructuring. The signature becomes:

```tsx
export function PeriodListClient({
  periods,
  onUpdate,
  onAddEvent,
  onMove,
  onMoveEvent,
  onDelete,
}: {
  periods: PeriodWithEvents[];
  onUpdate: (id: string, input: { name?: string; description?: string; date?: string }) => Promise<void>;
  onAddEvent: (
    periodId: string,
    input: { name: string; description: string; date: string; color: string },
  ) => Promise<void>;
  onMove: (id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>;
  onMoveEvent: (id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
```

2. Pass it to `PeriodCard`:

```tsx
          <SortableRow key={p.id} id={p.id}>
            <PeriodCard period={p} onUpdate={onUpdate} onAddEvent={onAddEvent} onDelete={onDelete} onMoveEvent={onMoveEvent} />
          </SortableRow>
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- PeriodCard`
Expected: PASS — all existing PeriodCard tests plus the new drag-handle test pass.

- [ ] **Step 6: Commit**

```bash
git add src/components/PeriodCard.tsx src/components/PeriodListClient.tsx tests/components/PeriodCard.test.tsx
git commit -m "feat: drag-and-drop reorder events within a period"
```

---

## Task 4: Wire the pages, add CSS, and verify end-to-end

**Files:**
- Modify: `src/app/timelines/[id]/page.tsx`
- Modify: `src/app/events/[id]/page.tsx`
- Modify: `src/app/globals.css`

- [ ] **Step 1: Wire `onMoveEvent` on the timeline page**

In `src/app/timelines/[id]/page.tsx`:

1. Update the events action import:

```tsx
import { createEvent, moveEvent } from "@/app/actions/events";
```

2. Add an `onMoveEvent` server action next to the other action wrappers (e.g. after `onMovePeriod`):

```tsx
  async function onMoveEvent(
    eventId: string,
    neighbors: { beforeId: string | null; afterId: string | null },
  ) {
    "use server";
    await moveEvent(eventId, neighbors);
  }
```

3. Pass it to `PeriodListClient`:

```tsx
      <PeriodListClient
        periods={timeline.periods.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          date: p.date,
          events: p.events.map((e) => ({
            id: e.id,
            name: e.name,
            description: e.description,
            date: e.date,
            color: e.color,
          })),
        }))}
        onUpdate={onUpdatePeriod}
        onAddEvent={onAddEvent}
        onMove={onMovePeriod}
        onMoveEvent={onMoveEvent}
        onDelete={onDeletePeriod}
      />
```

- [ ] **Step 2: Wire `onMoveScene` and `SceneListClient` on the event page**

In `src/app/events/[id]/page.tsx`:

1. Replace the `SceneCard` import with the `SceneListClient` import:

```tsx
import { SceneListClient } from "@/components/SceneListClient";
```

(Delete the line `import { SceneCard } from "@/components/SceneCard";`.)

2. Update the scenes action import:

```tsx
import { createScene, moveScene } from "@/app/actions/scenes";
```

3. Add an `onMoveScene` server action next to `onAddScene`:

```tsx
  async function onMoveScene(
    sceneId: string,
    neighbors: { beforeId: string | null; afterId: string | null },
  ) {
    "use server";
    await moveScene(sceneId, neighbors);
  }
```

4. Replace the inline scene grid:

```tsx
      {event.scenes.length === 0 ? (
        <p className="muted">No scenes yet.</p>
      ) : (
        <ul className="card-grid">
          {event.scenes.map((s) => (
            <SceneCard key={s.id} scene={s} />
          ))}
        </ul>
      )}
```

with:

```tsx
      {event.scenes.length === 0 ? (
        <p className="muted">No scenes yet.</p>
      ) : (
        <SceneListClient scenes={event.scenes} onMove={onMoveScene} />
      )}
```

- [ ] **Step 3: Add `.sortable-card` styling**

In `src/app/globals.css`, immediately after the existing `.drag-handle:active { ... }` rule, add:

```css
.sortable-card { touch-action: none; cursor: grab; }
.sortable-card:active { cursor: grabbing; }
```

- [ ] **Step 4: Run the full test suite**

Run: `npm test`
Expected: PASS — all suites green (component tests, action tests, ordering, smoke).

- [ ] **Step 5: Typecheck and lint**

Run: `npx tsc --noEmit`
Expected: no errors (confirms every page now supplies the required `onMoveEvent` / `onMove` props).

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 6: Manual verification**

Run: `npm run dev` and open a timeline in the browser.
- Expand a period; drag an event by its `⠿` handle to a new spot; confirm the order changes and survives a page refresh.
- Open an event; drag a scene card (the whole card) to a new grid position; confirm the order changes and survives a refresh.
- Click a scene card without dragging; confirm it still navigates to the scene page (the 4px click-vs-drag threshold).

- [ ] **Step 7: Commit**

```bash
git add src/app/timelines/[id]/page.tsx src/app/events/[id]/page.tsx src/app/globals.css
git commit -m "feat: wire event and scene reordering into timeline and event pages"
```

---

## Self-Review Notes

- **Spec coverage:** Events vertical reorder (Tasks 3–4) ✓; scenes grid whole-card reorder (Tasks 2, 4) ✓; `SortableList` `strategy` generalization, Approach A (Task 1) ✓; no backend/schema/action changes ✓; `router.refresh()` reconciliation ✓; click-vs-drag verification (Task 4 Step 6) ✓.
- **Type consistency:** `onMoveEvent` / `onMoveScene` / `onMove` all share the signature `(id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>`, matching the existing `movePeriod` wrappers and the `SortableList` `onMove` contract.
- **No placeholders:** every code step shows complete code.
- **Out of scope (unchanged):** timeline reordering; cross-container moves.
