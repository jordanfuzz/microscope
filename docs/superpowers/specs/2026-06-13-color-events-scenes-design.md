# Color for Events and Scenes — Design

**Date:** 2026-06-13
**Status:** Approved for planning

## Summary

Let authors assign a color to **Events** and **Scenes**. The color tints the
item's card background in the two list contexts where these items appear — the
Event list inside a Period card, and the Scene list on an Event page — giving a
quick visual coding of the world.

Colors are chosen from a fixed palette of **12 named colors** (no hex codes in
the UI), plus a **None** option (the default, untinted look). Color can be set
when creating an item (in the pop-out sidebar) and changed later from a control
on the item's own page.

This replaces the dormant, never-surfaced `tone` feature (a `LIGHT`/`DARK` enum
reserved on Period/Event/Scene but never wired to the UI).

## Goals

- Assign one palette color, or None, to an Event and to a Scene.
- Tinted background on `EventCard` (Period card's event list) and `SceneCard`
  (Event page's scene list).
- Set color on creation via the existing pop-out sidebar (`EditDrawer`).
- Change color afterward from a control on the Event/Scene page.
- A fixed, named palette presented as an easy-to-scan swatch grid.

## Non-goals (out of scope)

- Color on Periods or Timelines.
- Custom colors / hex input / color wheels.
- Filtering, grouping, or sorting by color.
- Migrating any existing data (the replaced `tone` field was never populated).

## The palette

A single source of truth: `src/lib/colors.ts` exports an ordered `PALETTE`
array of `{ key, name, hex }`. Hex values live **only** here — both the swatch
UI and the card backgrounds read from this module. `null` (stored as no value)
means "None".

| key | name | hex |
|-----------|------------|---------|
| rose | Rose | #f9c2cb |
| tangerine | Tangerine | #fbcfa6 |
| gold | Gold | #fbe39a |
| citron | Citron | #eef0a0 |
| lime | Lime | #cfe89a |
| emerald | Emerald | #a8e0bb |
| aqua | Aqua | #a3e2da |
| sky | Sky | #a8d4f5 |
| indigo | Indigo | #b9c0f4 |
| violet | Violet | #d0bdf3 |
| magenta | Magenta | #eebdec |
| steel | Steel | #c4ccd6 |

All tints are light enough that the existing dark body text (`--text`,
`#1d1d1f`) stays readable on top — no per-color text-color logic is needed.

`colorHex(key)` returns the hex for a key (or `undefined`). The stored value is
always a palette **key** string, never a hex.

## Data model

Prisma (v6, SQLite). One migration:

- **Drop** `tone` from `Period`, `Event`, and `Scene`.
- **Add** `color String?` to `Event` and `Scene`.

`tone` was never surfaced in the UI and holds no data, so dropping it is safe and
requires no data migration.

## Validation

In `src/lib/validation.ts`:

- **Remove** `toneSchema`.
- **Add** `colorSchema = z.enum([...PALETTE keys]).nullable()`, deriving the
  enum from `PALETTE` in `colors.ts` so the palette stays the single source of
  truth. An empty string from a form maps to `null` (None).

## UI components

### `ColorSwatchGrid` (new, client)

The reusable picker grid: a None cell plus 12 swatches, each a rounded square
with the color name beneath it, laid out in a compact grid (5 columns, tight
gap). The selected cell shows a ring + check. Props: `value: ColorKey | null`,
`onChange(value)`. This component is used in **both** the creation drawer and the
on-page edit dropdown so the two share one visual language.

### `ColorPicker` (new, client)

The on-page edit control. A button shows the current color (swatch + name +
caret). Clicking it opens a **true dropdown** anchored directly beneath the
button, containing a `ColorSwatchGrid`. Selecting a color (or None) applies the
change and closes the menu. The menu also closes on outside-click and Escape.
Props: `value`, `onChange`.

### `EditDrawer` (extend)

`DrawerField` gains an optional `type?: "text" | "color"` (default `"text"`,
preserving current behavior). A field with `type: "color"` renders a
`ColorSwatchGrid` bound to that field's value (the color key, or `""` for None).

### `EventCard` / `SceneCard` (extend)

Each accepts an optional `color` key. When set, the card gets an inline
`style={{ background: colorHex(color) }}`, overriding the default `.event-card` /
`.card` background. The existing `.card-clickable` hover (box-shadow + border
color) still applies; the tint remains on hover (inline style wins over the
class background — an accepted, deliberate trade-off).

### `EventHeader` / `SceneView` (extend)

- `EventHeader`: place a `ColorPicker` in the title row. `onChange` calls
  `updateEvent(eventId, { color })` then refreshes.
- `SceneView`: place a `ColorPicker` in the `.scene-actions` row (next to
  Delete / Edit script). `onChange` persists via the scene update path then
  refreshes.

## Server actions & data flow

- `events.ts`: add `color: colorSchema.optional().default(null)` to the create
  schema and `color` to the update schema (replacing `tone`); thread `color`
  through `createEvent` / `updateEvent` signatures and persist it.
- `scenes.ts`: same — add `color` to create + update schemas/signatures and
  persist.
- `periods.ts`: remove `tone` from the update schema and `updatePeriod`
  signature. No color is added to periods.
- **Page queries:** the timeline page query that loads periods → events must
  `select` the new `event.color`; the Event page query that loads scenes must
  `select` `scene.color`. The corresponding summary types (`EventSummary`, the
  scene shape in `SceneCard`) gain a `color` field.
- **Creation drawers:** the "New Event" drawer in `PeriodCard` and the "New
  Scene" drawer in `AddSceneButton` each gain a color field; their `onAdd*`
  inputs carry `color` through to the create actions.

## Styling

New CSS in `globals.css`, following existing conventions (BEM-ish classes, CSS
variables): the swatch grid (cells, dots, selected ring/check, the None
swatch), the `ColorPicker` button, and the anchored dropdown menu. Card tints
are applied inline from `colorHex`, keeping `colors.ts` the single source of
truth rather than duplicating the palette into CSS.

## Testing (TDD)

- **Unit (`validation.test.ts`):** replace the `tone` test with `colorSchema`
  tests — accepts each valid key, accepts `null`, rejects unknown strings.
- **Unit (`colors`):** palette integrity — 12 entries, unique keys, well-formed
  hex values; `colorHex` round-trips.
- **Action tests:** `createEvent` / `updateEvent` and `createScene` /
  `updateScene` persist `color`; `updatePeriod` no longer accepts `tone`.
- **e2e (Playwright):** create an Event with a color → its card shows the tint;
  change the color via the on-page dropdown → the tint updates; repeat for a
  Scene.

## Affected files (reference)

- `prisma/schema.prisma` (+ new migration)
- `src/lib/colors.ts` (new), `src/lib/validation.ts`
- `src/app/actions/events.ts`, `scenes.ts`, `periods.ts`
- `src/components/ColorSwatchGrid.tsx` (new), `ColorPicker.tsx` (new)
- `src/components/EditDrawer.tsx`, `EventCard.tsx`, `SceneCard.tsx`,
  `EventHeader.tsx`, `SceneView.tsx`, `PeriodCard.tsx`, `AddSceneButton.tsx`
- timeline page query (events), `src/app/events/[id]/page.tsx` (scenes)
- `src/app/globals.css`
- `tests/validation.test.ts`, action tests, `e2e/` spec
