# Microscope UI — Second Pass Design

**Date:** 2026-06-12
**Status:** Approved for planning
**Source:** [docs/second-pass-change-requests.md](../../second-pass-change-requests.md)

## Overview

The first pass produced a functional Microscope app. This second pass addresses 16 UI
change requests gathered during testing. The work is split into two phases:

- **Phase 1 — Polish & clickability:** purely cosmetic and interaction changes (CSS + small
  JSX). Touches no server actions or data flow. Independently verifiable.
- **Phase 2 — Period-card restructure + dates:** the meatier interaction redesign of the
  period card plus surfacing the already-wired `date` field in the UI.

Each phase is shippable on its own. Phase 1 carries near-zero risk; Phase 2 concentrates the
design decisions.

## Key facts about the existing code

- The `date` field is **already fully wired through the backend.** `createPeriod`,
  `updatePeriod`, `createEvent`, and `updateEvent` all accept and persist `date`; it is
  fetched and passed into components. Surfacing it is purely a missing-UI problem.
- `date` is stored as **free text** (`string | null`), not a calendar date. This fits a
  worldbuilding game where dates are in-world ("1242 IC", "The Third Age", "Spring"). The UI
  treats it as a free-text input.
- Every "make the card clickable" request shares the same starting point: a `<Link>` wraps
  only the title. The fix is to make the whole card the link/click target and add a hover
  effect.
- `EditDrawer` is a reusable pop-out sidebar already used by every Add button. The period
  Edit button reuses it directly.
- The markdown padding bug: `.scene-body` has `padding: 24px` and
  `.scene-body h1,h2,h3 { margin-top: 1.2em }` with no first-child reset, so the first
  heading's margin is additive on top of the container padding.
- `SortableRow` (in `SortableList.tsx`) is used **only** by `PeriodListClient`, so
  restructuring its layout for the period card is safe.

## Phase 1 — Polish & clickability

| Ref | Request | Change |
|-----|---------|--------|
| Timeline 1 | Whole timeline card clickable + hover | Wrap the card body in a block-level `<Link>`; remove the title-only underline link; add a card hover effect (subtle background tint + shadow + border tint). |
| Period/General 1 | Breadcrumb home affordance | Replace the `🔬` emoji link with the text **"Timelines"**; increase breadcrumb font-size from 14px to 15px. |
| Period/General 2 | Divider under header | Add a bottom border/rule below `TimelineHeader` on the timeline page, separating the title/description from the period list. |
| Event 1 | Whole event card clickable + hover | Make the entire event card a block-level `<Link>`; remove the title-only link; add a hover effect. |
| Event 2 | Description smaller + tighter | Reduce the event description font-size and trim its top/bottom padding/margin. |
| Event 4 | "+ Add Event" hover | Add a `.btn-ghost:hover` rule (accent-soft background, accent border). This rule also covers the "Edit script" button below. |
| Scene 1 | Whole scene card clickable + hover | Make the entire scene card a block-level `<Link>`; add a hover effect. |
| Scene 2 | Remove emoji | Remove the `🎭` prefix from scene card titles. |
| Scene-page 1 | "Edit script" hover | Covered by the shared `.btn-ghost:hover` rule. |
| Scene-page 2 | Markdown top padding | Add `.scene-body > *:first-child { margin-top: 0 }` so the first rendered heading is not additive with the container padding. |

**Files touched:** `src/app/globals.css`, `src/components/TimelineList.tsx`,
`src/components/Breadcrumbs.tsx`, `src/components/EventCard.tsx`,
`src/components/SceneCard.tsx`, `src/components/SceneView.tsx`,
`src/app/timelines/[id]/page.tsx`.

**Note on hover/clickable cards:** make the whole card a block-level `<Link>` (display:block)
rather than a JS click handler, so middle-click / open-in-new-tab and keyboard focus keep
working. The title reverts to plain text styling inside the link (no underline-on-hover);
the hover affordance moves to the card container.

## Phase 2 — Period-card restructure + dates (Layout B)

Layout B (chosen during brainstorming): drag handle in a left gutter (vertically centered),
Edit button inside the card's top-right corner with the date right-aligned beside it, whole
card clickable to expand/collapse.

### Period card

- **Drag handle → left gutter, vertically centered.** Change `SortableRow` from a stacked
  layout (handle above content) to a flex row `[handle][card]` with `align-items: center`, so
  the handle sits to the left of the card and is centered against the card's height.
- **Remove in-card inline editing.** The period name and description become static display
  text (drop the two `InlineEditableText` instances inside `PeriodCard`).
- **Edit button (top-right of card).** A `.btn-ghost` button in the card header opens the
  existing `EditDrawer` with fields **Name, Description, Date**, submitting to `updatePeriod`.
  It gets hover styling for free from the Phase 1 `.btn-ghost:hover` rule.
- **Whole card clickable to expand/collapse.** Clicking anywhere on the card toggles
  `expanded`; a chevron (▸ collapsed / ▾ expanded) is shown as a visual hint. The Edit button,
  the expanded events region, and the "+ Add Event" button call `stopPropagation` on click so
  they do not toggle the card. (Event rows navigate away on click but also stop propagation
  to be correct per the request.)

### Dates (free-text, displayed as right-aligned pills)

- **Create:** add a **Date** field to the **Add Period** drawer (`AddPeriodButton`) and the
  **Add Event** drawer.
- **Edit:** period date is settable via the new **Period Edit drawer** (above); event date is
  settable **inline on the Event page** via `EventHeader` (add a date field alongside the
  existing name/description inline editors).
- **Display:** period date as a pill in the card header (right of the title row, beside the
  Edit button); event date as a right-aligned pill on the event card.
- **Plumbing:** thread `date` through the timeline page's server-action wrappers
  (`onAddPeriod`, `onUpdatePeriod`, `onAddEvent`) and the corresponding component props. The
  server actions themselves already accept `date` — no action changes required.

**Files touched:** `src/components/PeriodCard.tsx`, `src/components/SortableList.tsx`,
`src/components/PeriodListClient.tsx`, `src/components/AddPeriodButton.tsx`,
`src/components/EventCard.tsx`, `src/components/EventHeader.tsx`,
`src/app/timelines/[id]/page.tsx`, `src/app/events/[id]/page.tsx`, `src/app/globals.css`.
The "+ Add Event" drawer is created inside `PeriodCard`, so its Date field is added there.

## Testing

- An existing Playwright e2e smoke test covers the full create/edit flow
  (`89517c3`). After each phase, run the build, lint, and the e2e test to confirm nothing
  regressed, and update/extend the smoke test where the interaction model changed (notably the
  period card: expand-by-card-click and edit-via-drawer rather than inline edit).
- Phase 1 changes are visual; verify by running the app and checking each card type's hover
  and click behavior, the breadcrumb, the divider, and markdown heading spacing.
- Phase 2: verify drag still works with the relocated handle, card expand/collapse including
  the stopPropagation cases (clicking events / Edit / Add Event does not toggle), and that
  dates can be set on create and edit and display as pills.

## Out of scope

- No changes to the data model or server actions (the `date` column and its validation
  already exist).
- No unrelated refactoring beyond what these requests require.
- The `tone` field present in the validation schemas is not surfaced by these requests and is
  left untouched.
