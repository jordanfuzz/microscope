# Delete actions for Timeline / Period / Event / Scene

**Date:** 2026-06-12
**Status:** Approved design — ready for implementation plan

## Goal

Let a user delete any level of the nested structure (Timeline → Period → Event →
Scene). Each level surfaces its delete control in a different place, and every
delete is gated by a confirmation. Because Prisma is configured with
`onDelete: Cascade` at every level, deleting a parent also deletes all of its
descendants; the confirmation copy must make that consequence clear.

## Background

- Next.js (App Router), React, Prisma 6 / SQLite, plain CSS in `globals.css`.
- All four `delete*` server actions already exist
  (`src/app/actions/{timelines,periods,events,scenes}.ts`); none have UI yet.
- Mutations follow a consistent pattern: server action runs `revalidatePath`,
  client calls `router.refresh()` (or `router.push()` to navigate away).
- Pages pass `"use server"` wrappers down to client components as props
  (e.g. `onUpdate`, `onAddEvent`). Some client components import their actions
  directly (`TimelineHeader`, `EventHeader`).
- There is no confirmation/modal component today. `EditDrawer` is the existing
  reusable form pattern (slide-in drawer with Cancel/Save).

## Decisions

- **Confirmation:** a single reusable `ConfirmDialog` modal, reused at all four
  levels. Chosen over `window.confirm()` for visual consistency and so it can
  stack cleanly over the period edit drawer.
- **Confirmation copy:** generic cascade warning (no exact descendant counts),
  e.g. "…this permanently deletes the timeline and everything inside it." Leaf
  scenes omit the children clause.

## Components & changes

### 1. New component: `ConfirmDialog` (`src/components/ConfirmDialog.tsx`)

Client component.

Props:

| Prop | Type | Notes |
|---|---|---|
| `open` | `boolean` | When false, renders nothing. |
| `title` | `string` | e.g. "Delete period?" |
| `message` | `string` | Generic cascade warning, supplied by the caller. |
| `confirmLabel` | `string?` | Defaults to `"Delete"`. |
| `onConfirm` | `() => void \| Promise<void>` | Awaited inside a `useTransition`. |
| `onCancel` | `() => void` | Backdrop click and Cancel button both call this. |

Behavior:

- Centered modal overlay. Clicking the backdrop or **Cancel** calls `onCancel`;
  clicks inside the modal `stopPropagation`.
- The confirm action runs inside `useTransition`; the confirm button is disabled
  while pending so a double-click cannot double-delete.
- Confirm button is danger-styled. Cancel on the left, Delete on the right.

CSS (new, in `src/app/globals.css`): `.modal-overlay`, `.modal`, `.modal-title`,
`.modal-message`, `.modal-actions`, and a `.btn-danger` button style. The
overlay uses a z-index above the drawer (drawer is `z-index: 50`) so it stacks
correctly when opened from the period edit drawer.

Each of the four call sites owns its own `ConfirmDialog` open-state and message.

### 2. Timeline delete — `TimelineHeader`

- File: `src/components/TimelineHeader.tsx` (already a client component that
  imports `updateTimeline`).
- Add a titlebar row that places a **Delete** button floated to the right of the
  `<h1>`. The description stays below.
- Import and call `deleteTimeline` directly. Clicking Delete opens
  `ConfirmDialog`; on confirm, `await deleteTimeline(timelineId)` then
  `router.push("/")`.
- Confirm copy: `Delete "{name}"? This permanently deletes the timeline and
  everything inside it. This can't be undone.`

### 3. Period delete — `EditDrawer` + `PeriodCard` + prop threading

- **`EditDrawer`** (`src/components/EditDrawer.tsx`): add optional
  `onDelete?: () => void` and `deleteLabel?: string` props. When `onDelete` is
  present, render a danger button (`type="button"`, so it never submits the
  form) on the **left** of `.drawer-actions`, with Cancel/Save remaining on the
  right. When absent, the drawer renders exactly as today (create-drawers are
  unaffected).
- **Prop threading** mirrors the existing `onUpdate`/`onAddEvent` pattern:
  - `src/app/timelines/[id]/page.tsx`: add an `onDeletePeriod` `"use server"`
    wrapper calling `deletePeriod`, pass it to `PeriodListClient`.
  - `src/components/PeriodListClient.tsx`: thread `onDelete` through to each
    `PeriodCard`.
  - `src/components/PeriodCard.tsx`: pass `onDelete` (opening a `ConfirmDialog`)
    into the period `EditDrawer`. On confirm, `await onDelete(period.id)`, close
    the drawer, `router.refresh()`. The `ConfirmDialog` renders within the
    period card (the existing `stopPropagation` wrapper) so the card's
    click-to-expand is not triggered.
- The `ConfirmDialog` opens on top of the still-open edit drawer.
- Confirm copy: `Delete "{name}"? This permanently deletes the period and
  everything inside it. This can't be undone.`

### 4. Event delete — `EventHeader` + event page query

- File: `src/components/EventHeader.tsx` (already a client component that imports
  `updateEvent`).
- Add a titlebar row with a **Delete** button floated right of the `<h1>`.
- `EventHeader` needs the parent `timelineId` to navigate back after delete.
  - `src/app/events/[id]/page.tsx`: extend the Prisma query with
    `include: { period: { select: { timelineId: true } } }` and pass
    `timelineId` into `EventHeader`.
- Import and call `deleteEvent` directly. On confirm,
  `await deleteEvent(eventId)` then `router.push("/timelines/{timelineId}")`.
- Confirm copy: `Delete "{name}"? This permanently deletes the event and
  everything inside it. This can't be undone.`

### 5. Scene delete — `SceneView` + scene page wrapper

- File: `src/components/SceneView.tsx`.
- In `.scene-titlebar`, add a **Delete** button to the **left** of the
  "Edit script" button.
- Add an `onDelete` prop (mirrors `onSaveTitle`/`onSaveBody`) and pass the parent
  `eventId` so the view can navigate after delete.
  - `src/app/scenes/[id]/page.tsx`: add an `onDelete` `"use server"` wrapper
    calling `deleteScene`, and pass `eventId` (already on `scene.eventId`).
- On confirm, `await onDelete()` then `router.push("/events/{eventId}")`.
- Confirm copy (leaf, no children clause): `Delete this scene? This can't be
  undone.`

### 6. Action bug fix — `deleteEvent`

`deleteEvent` currently performs the delete with no `revalidatePath`. Fix it to
look up the event's `period.timelineId` (or capture it from the deleted record)
and `revalidatePath("/timelines/{timelineId}")`, so the timeline page is fresh
when the user lands back on it. The other three delete actions already revalidate
correctly.

## Post-delete navigation summary

| Level | After confirmed delete |
|---|---|
| Timeline | `router.push("/")` |
| Period | close drawer, `router.refresh()` (stay on timeline page) |
| Event | `router.push("/timelines/{timelineId}")` |
| Scene | `router.push("/events/{eventId}")` |

## Testing

Extend the existing e2e smoke test (`e2e/smoke.spec.ts`, Playwright) to cover at
least one delete-with-confirmation flow end to end, and assert that **Cancel does
not delete**.

## Out of scope (YAGNI)

- Undo / soft-delete / trash.
- Exact descendant counts in the confirmation.
- Bulk/multi-select delete.
- Keyboard-shortcut deletion.

## Files touched

- New: `src/components/ConfirmDialog.tsx`
- Edit: `src/app/globals.css` (modal + `.btn-danger` styles)
- Edit: `src/components/EditDrawer.tsx`
- Edit: `src/components/TimelineHeader.tsx`
- Edit: `src/components/EventHeader.tsx`
- Edit: `src/components/SceneView.tsx`
- Edit: `src/components/PeriodCard.tsx`
- Edit: `src/components/PeriodListClient.tsx`
- Edit: `src/app/timelines/[id]/page.tsx`
- Edit: `src/app/events/[id]/page.tsx`
- Edit: `src/app/scenes/[id]/page.tsx`
- Edit: `src/app/actions/events.ts` (`deleteEvent` revalidate fix)
- Edit: `e2e/smoke.spec.ts`
