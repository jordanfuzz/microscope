# Reordering Events and Scenes — Design

Date: 2026-06-14

## Goal

Let users drag-and-drop to reorder **events within a period** (in the period drawer
on the timeline page) and **scenes within an event** (on the event page), matching
the existing period reordering behavior.

Timelines are intentionally out of scope — they are not reorderable and that does
not change.

## Background — what already exists

This feature is almost entirely already built on the backend. Research found:

- **Server actions** `moveEvent` ([`src/app/actions/events.ts`](../../../src/app/actions/events.ts))
  and `moveScene` ([`src/app/actions/scenes.ts`](../../../src/app/actions/scenes.ts))
  already exist, each mirroring `movePeriod`: they take
  `{ beforeId, afterId }` neighbors, compute a fractional position via
  `insertPosition`, persist it, and revalidate the relevant paths.
- Both actions are already covered by passing tests
  (`tests/actions/events.test.ts`, `tests/actions/scenes.test.ts`).
- The Prisma schema has `position Float` on `Event` and `Scene`, and both pages
  query their children `orderBy: { position: "asc" }`.
- `SortableList` / `SortableRow` ([`src/components/SortableList.tsx`](../../../src/components/SortableList.tsx))
  are generic, reusable dnd-kit wrappers — not period-specific.

**Conclusion:** No backend, schema, or action changes are required. This is purely
a frontend wiring task.

## What's missing

1. **Events** — [`src/components/PeriodCard.tsx`](../../../src/components/PeriodCard.tsx)
   renders a plain `<ul className="event-list">` of `EventCard`s with no drag wiring.
2. **Scenes** — [`src/app/events/[id]/page.tsx`](../../../src/app/events/[id]/page.tsx)
   renders a plain `<ul className="card-grid">` of `SceneCard`s. It is a server
   component with no client interactivity wrapper, and its layout is a multi-column
   CSS grid rather than a vertical list.

## Design decisions

### Events: exact reuse of the period mechanic

Events use the identical mechanic to periods: a single-column vertical list with a
left-side `⠿` drag handle (the `event-list` is already a vertical flex column).

- Thread a new `onMoveEvent(eventId, neighbors)` server action from the timeline
  page down through `PeriodListClient` → `PeriodCard`.
- In `PeriodCard`, wrap the event list in `SortableList` (vertical strategy) and each
  `EventCard` in `SortableRow`.
- Each period card is *already* rendered inside a `SortableRow` (for period
  reordering), so the event `DndContext` is nested inside the period `DndContext`.
  dnd-kit supports nested contexts; each context handles only its own sortable items.

### Scenes: keep the grid, drag the whole card

Per the chosen direction, scenes keep their multi-column grid layout and the **whole
card** is draggable (no separate handle), using dnd-kit's `rectSortingStrategy`.

- A click without movement navigates via the card's existing `<Link>`; a drag (>4px)
  reorders. This is handled by the existing `PointerSensor`
  `activationConstraint: { distance: 4 }` and must be verified during testing.

### Generalize `SortableList` with a `strategy` prop (Approach A)

Rather than duplicate dnd-kit boilerplate, generalize the existing module:

- Add an optional `strategy` prop to `SortableList`: `"vertical"` (default, current
  behavior using `verticalListSortingStrategy`) or `"grid"` (using
  `rectSortingStrategy`). The `onMove` / neighbor-computation logic is unchanged.
- Add a handle-less sortable item variant for the grid case — a `SortableCard`
  (or equivalent) where the drag listeners are applied to the whole card element
  instead of a dedicated handle button. `SortableRow` (handle-based) stays as-is for
  periods and events.
- Build a thin `SceneListClient` (mirror of `PeriodListClient`) that renders the
  `card-grid`, uses `SortableList` with `strategy="grid"`, wraps each `SceneCard` in
  the handle-less sortable item, and calls `onMoveScene`.

This keeps all drag-and-drop wiring centralized in `SortableList.tsx`, consistent
with how the codebase already factors this concern.

## Components and data flow

**Events**
```
timelines/[id]/page.tsx
  defines onMoveEvent (server action wrapping moveEvent)
  → PeriodListClient (passes onMoveEvent through)
    → PeriodCard (renders SortableList[vertical] of SortableRow→EventCard)
      → onMoveEvent(eventId, { beforeId, afterId })  → moveEvent action
```

**Scenes**
```
events/[id]/page.tsx
  defines onMoveScene (server action wrapping moveScene)
  → SceneListClient (new; renders SortableList[grid] of SortableCard→SceneCard)
    → onMoveScene(sceneId, { beforeId, afterId })  → moveScene action
```

After a successful move, the client calls `router.refresh()` to re-fetch the
server-ordered list (same pattern as `PeriodListClient`).

## Error handling

Same as the existing period flow: the move server action runs and revalidates; on
failure the action throws and the optimistic dnd-kit reorder is reconciled by
`router.refresh()` re-fetching the canonical order. No new error UI is introduced.

## Testing

- **New:** component test for `SceneListClient` — renders scenes in order, invokes
  `onMoveScene` with correct neighbor ids on drag end (mirroring
  `tests/components/SortableList.test.tsx` and `PeriodCard.test.tsx` patterns).
- **New:** component test confirming `PeriodCard` wires event drag to `onMoveEvent`
  with correct neighbor ids.
- **Existing/unchanged:** `moveEvent` / `moveScene` action tests already pass and
  need no changes.
- **Manual/e2e verification:** confirm whole-card scene drag still allows click-to-
  navigate (the `distance: 4` click-vs-drag boundary).

## Out of scope

- Reordering timelines.
- Any change to the move server actions, ordering math, or schema.
- Cross-container moves (moving an event to a different period, or a scene to a
  different event) — reordering is within the same parent only.
