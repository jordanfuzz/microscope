# Microscope UI Second Pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the 16 second-pass UI change requests to the Microscope app in two shippable phases — cosmetic/clickability polish first, then the period-card interaction redesign plus surfacing the date field.

**Architecture:** Next.js 16 App Router with React Server Components. Pages are server components that pass server actions down to small `"use client"` components. Styling is a single global stylesheet (`src/app/globals.css`) with utility-ish classes. The `date` field already exists end-to-end in the data model and server actions; this plan only adds UI for it. Drag-and-drop uses `@dnd-kit` via `SortableList`/`SortableRow`.

**Tech Stack:** TypeScript, Next.js 16, React 19, Prisma 6 (SQLite), Vitest + Testing Library (component/unit), Playwright (e2e), `@dnd-kit`.

---

## Conventions for this plan

**Spec:** [docs/superpowers/specs/2026-06-12-microscope-ui-second-pass-design.md](../specs/2026-06-12-microscope-ui-second-pass-design.md)

**Verification commands** (run from repo root):
- Single unit/component test: `npm test -- <path>` (e.g. `npm test -- tests/components/PeriodCard.test.tsx`)
- All unit/component tests: `npm test`
- Lint: `npm run lint`
- Production build: `npm run build`
- End-to-end: `npm run test:e2e` (Playwright auto-starts the dev server on port 3100)

**On testing CSS:** Several requests are pure visual changes (hover effects, padding, a divider). jsdom does not compute layout or `:hover`, so these are **verified by building + running the app**, not by unit tests. Where a change alters *behavior* or *DOM/markup* (a card becoming a link, the expand interaction, date wiring, emoji removal), there is a real Vitest assertion. Each task states which kind it is.

**Commit style:** small commits per task. End each commit message body with:
```
Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>
```

---

# PHASE 1 — Polish & clickability

No server-action or data changes. Pure CSS + small JSX. Each task is independently shippable.

---

### Task 1: Shared clickable-card styles + Timeline card is fully clickable

**Requests:** Timeline List #1.

**Files:**
- Modify: `src/components/TimelineList.tsx`
- Modify: `src/app/globals.css`
- Test: `tests/components/TimelineList.test.tsx`

- [ ] **Step 1: Update the failing test** — assert the whole card (including description) is inside the link

Replace the first `it(...)` block in `tests/components/TimelineList.test.tsx` with:

```tsx
  it("makes the whole card a link to its page, including the description", () => {
    render(<TimelineList timelines={timelines} onCreate={vi.fn()} />);
    const link = screen.getByRole("link", { name: /Aether/ });
    expect(link).toHaveAttribute("href", "/timelines/1");
    expect(link).toHaveTextContent("A floating world");
  });
```

- [ ] **Step 2: Run the test, verify it fails**

Run: `npm test -- tests/components/TimelineList.test.tsx`
Expected: FAIL — the link currently wraps only `<h3>`, so it does not contain "A floating world".

- [ ] **Step 3: Make the whole card a link in `TimelineList.tsx`**

Replace the `<ul className="card-grid">…</ul>` block (the `timelines.map(...)`) with:

```tsx
        <ul className="card-grid">
          {timelines.map((t) => (
            <li key={t.id} className="card card-clickable">
              <Link href={`/timelines/${t.id}`} className="card-link">
                <h3>{t.name}</h3>
                {t.description && <p className="muted">{t.description}</p>}
              </Link>
            </li>
          ))}
        </ul>
```

- [ ] **Step 4: Add the shared clickable-card + card-link styles to `globals.css`**

After the existing `.card { … }` rule (around line 32), add:

```css
.card-clickable { cursor: pointer; transition: background .12s ease, box-shadow .12s ease, border-color .12s ease; }
.card-clickable:hover { background: #fcfcff; border-color: #d6d9ff; box-shadow: 0 1px 6px rgba(91,108,255,.12); }
.card-link { display: block; color: inherit; text-decoration: none; }
.card-link:hover { text-decoration: none; }
```

- [ ] **Step 5: Run the test, verify it passes**

Run: `npm test -- tests/components/TimelineList.test.tsx`
Expected: PASS (both `it` blocks).

- [ ] **Step 6: Visually verify** the timeline list — run `npm run dev`, open `/`. The whole card should highlight on hover and be clickable; the title should no longer be a blue underline-on-hover link.

- [ ] **Step 7: Commit**

```bash
git add src/components/TimelineList.tsx src/app/globals.css tests/components/TimelineList.test.tsx
git commit -m "feat: make timeline cards fully clickable with hover"
```

---

### Task 2: Breadcrumb home label + larger font

**Requests:** Period List / General #1.

**Files:**
- Modify: `src/components/Breadcrumbs.tsx`
- Modify: `src/app/globals.css`
- Test: `tests/components/Breadcrumbs.test.tsx`

- [ ] **Step 1: Add a failing test** for the home crumb label

Add this `it(...)` block inside the `describe("Breadcrumbs", …)` in `tests/components/Breadcrumbs.test.tsx`:

```tsx
  it("renders a labeled home link to the timelines list", () => {
    render(<Breadcrumbs trail={[{ label: "World", href: "/timelines/1" }]} />);
    expect(screen.getByRole("link", { name: "Timelines" })).toHaveAttribute("href", "/");
  });
```

- [ ] **Step 2: Run the test, verify it fails**

Run: `npm test -- tests/components/Breadcrumbs.test.tsx`
Expected: FAIL — the home link currently has the accessible name "🔬", not "Timelines".

- [ ] **Step 3: Change the home crumb in `Breadcrumbs.tsx`**

Replace `<Link href="/">🔬</Link>` with:

```tsx
      <Link href="/" className="crumb-home">Timelines</Link>
```

- [ ] **Step 4: Bump the breadcrumb font size in `globals.css`**

Replace the existing `.breadcrumbs { … }` rule (line ~29) with:

```css
.breadcrumbs { display: flex; gap: 8px; align-items: center; color: var(--muted); margin-bottom: 16px; font-size: 15px; }
```

- [ ] **Step 5: Run the test, verify it passes**

Run: `npm test -- tests/components/Breadcrumbs.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/Breadcrumbs.tsx src/app/globals.css tests/components/Breadcrumbs.test.tsx
git commit -m "feat: label breadcrumb home as Timelines and enlarge breadcrumb text"
```

---

### Task 3: Divider between the timeline header and the period list

**Requests:** Period List / General #2.

**Files:**
- Modify: `src/app/timelines/[id]/page.tsx`
- Modify: `src/app/globals.css`

This is a **visual-only** change (no unit test — a styled divider element).

- [ ] **Step 1: Add a divider element** in `src/app/timelines/[id]/page.tsx`

In the returned JSX, insert an `<hr>` between `<TimelineHeader … />` and `<PeriodListClient … />`:

```tsx
      <TimelineHeader timelineId={id} name={timeline.name} description={timeline.description} />
      <hr className="section-divider" />
      <PeriodListClient
```

- [ ] **Step 2: Style the divider** in `globals.css`

After the `.timeline-header { … }` rule (line ~55), add:

```css
.section-divider { border: 0; border-top: 1px solid var(--border); margin: 0 0 20px; }
```

> Note: do NOT add the border to `.timeline-header` itself — that class is reused by the Event page header (`EventHeader`), and the divider is only wanted on the timeline/period-list page.

- [ ] **Step 3: Visually verify** — `npm run dev`, open a timeline. A thin rule should separate the title/description from the period list.

- [ ] **Step 4: Commit**

```bash
git add src/app/timelines/[id]/page.tsx src/app/globals.css
git commit -m "feat: add divider between timeline header and period list"
```

---

### Task 4: Event card fully clickable + hover + tighter description

**Requests:** Event Cards #1, #2.

**Files:**
- Modify: `src/components/EventCard.tsx`
- Modify: `src/app/globals.css`
- Test (create): `tests/components/EventCard.test.tsx`

- [ ] **Step 1: Write a failing test** — create `tests/components/EventCard.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EventCard } from "@/components/EventCard";

describe("EventCard", () => {
  it("makes the whole event card a link including its description", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: "A long siege.", date: null }} />,
    );
    const link = screen.getByRole("link", { name: /First Siege/ });
    expect(link).toHaveAttribute("href", "/events/e1");
    expect(link).toHaveTextContent("A long siege.");
  });
});
```

- [ ] **Step 2: Run the test, verify it fails**

Run: `npm test -- tests/components/EventCard.test.tsx`
Expected: FAIL — the link currently wraps only the title, not the description.

- [ ] **Step 3: Rewrite `EventCard.tsx`** so the whole card is the link

```tsx
import Link from "next/link";

export type EventSummary = {
  id: string;
  name: string;
  description: string | null;
  date: string | null;
};

export function EventCard({ event }: { event: EventSummary }) {
  return (
    <li className="event-card card-clickable">
      <Link href={`/events/${event.id}`} className="card-link">
        <span className="event-row">
          <strong>{event.name}</strong>
          {event.date && <span className="event-date">{event.date}</span>}
        </span>
        {event.description && <p className="event-desc muted">{event.description}</p>}
      </Link>
    </li>
  );
}
```

> The `.event-date` pill styling and the right-float happen in Task 11; here it keeps its current span.

- [ ] **Step 4: Tighten the description + add the row layout in `globals.css`**

Replace the existing `.event-card { … }` and `.event-date { … }` rules (lines ~64-65) with:

```css
.event-card { padding: 8px 10px; background: var(--bg); border: 1px solid var(--border); border-radius: 8px; }
.event-row { display: flex; align-items: center; gap: 8px; }
.event-desc { margin: 2px 0 0; font-size: 12px; line-height: 1.4; }
.event-date { margin-left: 8px; font-size: 12px; color: var(--muted); }
```

- [ ] **Step 5: Run the test, verify it passes**

Run: `npm test -- tests/components/EventCard.test.tsx`
Expected: PASS.

- [ ] **Step 6: Run the PeriodCard test** to confirm the event-link change didn't break it

Run: `npm test -- tests/components/PeriodCard.test.tsx`
Expected: PASS — it matches the event link by the regex `/First Siege/`, which still holds.

- [ ] **Step 7: Commit**

```bash
git add src/components/EventCard.tsx src/app/globals.css tests/components/EventCard.test.tsx
git commit -m "feat: make event cards fully clickable and tighten description"
```

---

### Task 5: Scene card fully clickable + hover + remove emoji

**Requests:** Event Page (Scenes List) #1, #2.

**Files:**
- Modify: `src/components/SceneCard.tsx`
- Test: `tests/components/SceneCard.test.tsx`

(The `.card-clickable` / `.card-link` hover styles already exist from Task 1.)

- [ ] **Step 1: Update the test** — replace the `it(...)` in `tests/components/SceneCard.test.tsx`:

```tsx
  it("links to the scene page with a plain title (no emoji)", () => {
    render(<SceneCard scene={{ id: "s1", title: "The last council" }} />);
    const link = screen.getByRole("link", { name: /The last council/ });
    expect(link).toHaveAttribute("href", "/scenes/s1");
    expect(link).not.toHaveTextContent("🎭");
  });
```

- [ ] **Step 2: Run the test, verify it fails**

Run: `npm test -- tests/components/SceneCard.test.tsx`
Expected: FAIL — the title currently renders "🎭 The last council".

- [ ] **Step 3: Rewrite `SceneCard.tsx`**

```tsx
import Link from "next/link";

export function SceneCard({ scene }: { scene: { id: string; title: string } }) {
  return (
    <li className="card scene-card card-clickable">
      <Link href={`/scenes/${scene.id}`} className="card-link">
        <h3>{scene.title}</h3>
      </Link>
    </li>
  );
}
```

- [ ] **Step 4: Run the test, verify it passes**

Run: `npm test -- tests/components/SceneCard.test.tsx`
Expected: PASS.

- [ ] **Step 5: Visually verify** — scene cards highlight on hover, are clickable anywhere, and show no 🎭.

- [ ] **Step 6: Commit**

```bash
git add src/components/SceneCard.tsx tests/components/SceneCard.test.tsx
git commit -m "feat: make scene cards fully clickable and drop the emoji"
```

---

### Task 6: Ghost-button hover + markdown first-heading padding fix

**Requests:** Event Cards #4 ("+ Add Event" hover), Scene Page #1 ("Edit script" hover), Scene Page #2 (markdown H1 top padding).

**Files:**
- Modify: `src/app/globals.css`

Both are **visual-only** CSS changes. A single `.btn-ghost:hover` rule covers every ghost button ("+ Add Event", "+ Add Scene", "Edit script", and the period Edit button added in Phase 2).

- [ ] **Step 1: Add the ghost-button hover rule** in `globals.css`

Replace the existing `.btn-ghost { … }` line (~line 36) with:

```css
.btn-ghost { background: transparent; color: var(--accent); border: 1px dashed var(--border); }
.btn-ghost:hover { background: var(--accent-soft); border-color: var(--accent); }
```

- [ ] **Step 2: Fix the additive first-heading margin** in `globals.css`

Replace the existing `.scene-body h1, .scene-body h2, .scene-body h3 { margin-top: 1.2em; }` rule (~line 71) with:

```css
.scene-body h1, .scene-body h2, .scene-body h3 { margin-top: 1.2em; }
.scene-body > *:first-child { margin-top: 0; }
```

- [ ] **Step 3: Visually verify**:
  - Run `npm run dev`. On a scene page, the "Edit script" button shows a hover effect; inside an expanded period, "+ Add Event" shows a hover effect.
  - Open a scene whose body starts with `# Heading`. The heading should sit at the top of the rendered box with the normal 24px container padding only — no extra additive gap above it.

- [ ] **Step 4: Commit**

```bash
git add src/app/globals.css
git commit -m "feat: add ghost-button hover and fix markdown first-heading padding"
```

---

### Task 7: Phase 1 verification gate

**Files:** none (verification only).

- [ ] **Step 1: Run the full unit/component suite**

Run: `npm test`
Expected: PASS (all files).

- [ ] **Step 2: Lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Production build**

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: End-to-end smoke**

Run: `npm run test:e2e`
Expected: PASS. (Phase 1 does not change the create→period→event→scene flow or the accessible names the test relies on, so the existing `e2e/smoke.spec.ts` passes unchanged.)

- [ ] **Step 5: Commit** (only if any incidental fixes were needed; otherwise skip)

---

# PHASE 2 — Period-card restructure + dates (Layout B)

Layout B: drag handle in a left gutter (vertically centered); Edit button in the card's top-right with the date pill beside it; the whole card is clickable to expand/collapse.

---

### Task 8: Move the drag handle into a left gutter, vertically centered

**Requests:** Period Cards #1.

**Files:**
- Modify: `src/components/SortableList.tsx`
- Modify: `src/app/globals.css`

`SortableRow` is used **only** by `PeriodListClient`, so this layout change is safe. This is primarily visual; the markup change (adding a class) has no behavioral assertion, so verify visually.

- [ ] **Step 1: Add a class to the sortable row wrapper** in `SortableList.tsx`

In `SortableRow`, change the wrapper `<div>` to add `className="sortable-row"`:

```tsx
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
```

- [ ] **Step 2: Lay out the row as `[handle][card]` in `globals.css`**

Replace the existing `.drag-handle { … }` rule (~line 66) with:

```css
.sortable-row { display: flex; align-items: center; gap: 8px; }
.sortable-row > :last-child { flex: 1; }
.drag-handle { display: flex; align-items: center; align-self: stretch; background: none; border: 0; cursor: grab; color: var(--muted); font-size: 16px; padding: 0 2px; }
.drag-handle:active { cursor: grabbing; }
```

> `align-items: center` on the row centers the handle against the card's full height; `align-self: stretch` + flex centering keeps the grip vertically centered as the card grows when expanded.

- [ ] **Step 3: Verify drag still works** — `npm run dev`, open a timeline with ≥2 periods. The grip sits to the left of each card, vertically centered, and dragging it still reorders periods.

- [ ] **Step 4: Run the SortableList unit test** (ensure the `neighborsAfterMove` logic test still passes)

Run: `npm test -- tests/components/SortableList.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/SortableList.tsx src/app/globals.css
git commit -m "feat: move period drag handle into a vertically-centered left gutter"
```

---

### Task 9: Period card — static text, click-to-expand, edit drawer with date

**Requests:** Period Cards #2, #3, and the period half of #4 (date).

**Files:**
- Modify: `src/components/PeriodCard.tsx`
- Modify: `src/components/PeriodListClient.tsx`
- Modify: `src/app/timelines/[id]/page.tsx`
- Modify: `src/app/globals.css`
- Test: `tests/components/PeriodCard.test.tsx`

- [ ] **Step 1: Rewrite the PeriodCard test** to express the new behavior

Replace the entire body of `tests/components/PeriodCard.test.tsx` (keep the imports/mocks at top) with these `describe` contents:

```tsx
describe("PeriodCard", () => {
  it("shows the period name and date, and hides events until expanded", () => {
    render(<PeriodCard period={period} {...actions} />);
    expect(screen.getByText("The Long War")).toBeInTheDocument();
    expect(screen.getByText("Year 400")).toBeInTheDocument();
    expect(screen.queryByText("First Siege")).not.toBeInTheDocument();
  });

  it("expands to reveal events when the card body is clicked", async () => {
    render(<PeriodCard period={period} {...actions} />);
    await userEvent.click(screen.getByText("The Long War"));
    expect(screen.getByRole("link", { name: /First Siege/ })).toHaveAttribute("href", "/events/e1");
  });

  it("stays expanded when a nested event is clicked", async () => {
    render(<PeriodCard period={period} {...actions} />);
    await userEvent.click(screen.getByText("The Long War")); // expand
    await userEvent.click(screen.getByRole("link", { name: /First Siege/ }));
    expect(screen.getByRole("link", { name: /The Betrayal/ })).toBeInTheDocument();
  });

  it("opens the edit drawer with current values and saves name/description/date", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<PeriodCard period={period} onUpdate={onUpdate} onAddEvent={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit period" }));
    expect(screen.getByLabelText("Date")).toHaveValue("Year 400");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onUpdate).toHaveBeenCalledWith("p1", {
      name: "The Long War",
      description: "A generation of siege.",
      date: "Year 400",
    });
  });

  it("does not expand the card when the edit button is clicked", async () => {
    render(<PeriodCard period={period} {...actions} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit period" }));
    expect(screen.queryByText("First Siege")).not.toBeInTheDocument();
  });

  it("adds an event with a date through the add-event drawer", async () => {
    const onAddEvent = vi.fn().mockResolvedValue(undefined);
    render(<PeriodCard period={period} onUpdate={vi.fn()} onAddEvent={onAddEvent} />);
    await userEvent.click(screen.getByText("The Long War")); // expand
    await userEvent.click(screen.getByRole("button", { name: "+ Add Event" }));
    await userEvent.type(screen.getByLabelText("Name"), "Third Siege");
    await userEvent.type(screen.getByLabelText("Date"), "Year 401");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAddEvent).toHaveBeenCalledWith("p1", {
      name: "Third Siege",
      description: "",
      date: "Year 401",
    });
  });
});
```

- [ ] **Step 2: Run the test, verify it fails**

Run: `npm test -- tests/components/PeriodCard.test.tsx`
Expected: FAIL — there is no "Edit period" button, no click-to-expand, no Date field yet.

- [ ] **Step 3: Rewrite `PeriodCard.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EventCard, type EventSummary } from "./EventCard";
import { EditDrawer } from "./EditDrawer";

export type PeriodWithEvents = {
  id: string;
  name: string;
  description: string | null;
  date: string | null;
  events: EventSummary[];
};

export function PeriodCard({
  period,
  onUpdate,
  onAddEvent,
}: {
  period: PeriodWithEvents;
  onUpdate: (id: string, input: { name?: string; description?: string; date?: string }) => Promise<void>;
  onAddEvent: (periodId: string, input: { name: string; description: string; date: string }) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const router = useRouter();

  return (
    <li className="card period-card card-clickable" onClick={() => setExpanded((v) => !v)}>
      <div className="period-head">
        <span className="period-chevron" aria-hidden="true">{expanded ? "▾" : "▸"}</span>
        <h2 className="period-title">{period.name}</h2>
        {period.date && <span className="period-date">{period.date}</span>}
        <span className="period-head-spacer" />
        <button
          className="btn-ghost period-edit"
          aria-label="Edit period"
          onClick={(e) => {
            e.stopPropagation();
            setEditing(true);
          }}
        >
          ✎ Edit
        </button>
      </div>

      {period.description && <p className="period-desc muted">{period.description}</p>}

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

      {/* Drawers are visually outside the card; stop clicks from toggling expand. */}
      <div onClick={(e) => e.stopPropagation()}>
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
        />

        <EditDrawer
          open={adding}
          title="New Event"
          fields={[
            { name: "name", label: "Name", value: "" },
            { name: "description", label: "Description", value: "", multiline: true },
            { name: "date", label: "Date", value: "", placeholder: "e.g. Spring" },
          ]}
          onSubmit={async (v) => {
            await onAddEvent(period.id, { name: v.name, description: v.description, date: v.date });
            setAdding(false);
            router.refresh();
          }}
          onClose={() => setAdding(false)}
        />
      </div>
    </li>
  );
}
```

> Removed: both `InlineEditableText` instances and the standalone `expander` button. The card itself is now the expand toggle. `stopPropagation` guards the Edit button, the expanded events region (so clicking events or "+ Add Event" never collapses the card), and the drawer subtree.

- [ ] **Step 4: Widen the `onUpdate` / `onAddEvent` prop types in `PeriodListClient.tsx`**

Replace the `onUpdate` and `onAddEvent` lines in the `PeriodListClient` props type with:

```tsx
  onUpdate: (id: string, input: { name?: string; description?: string; date?: string }) => Promise<void>;
  onAddEvent: (periodId: string, input: { name: string; description: string; date: string }) => Promise<void>;
```

(No other change in this file — it just forwards the props.)

- [ ] **Step 5: Thread `date` through the server-action wrappers in `src/app/timelines/[id]/page.tsx`**

Replace the `onUpdatePeriod` and `onAddEvent` inner functions with:

```tsx
  async function onUpdatePeriod(
    periodId: string,
    input: { name?: string; description?: string; date?: string },
  ) {
    "use server";
    await updatePeriod(periodId, input);
  }
  async function onAddEvent(periodId: string, input: { name: string; description: string; date: string }) {
    "use server";
    await createEvent({ periodId, name: input.name, description: input.description, date: input.date });
  }
```

(`updatePeriod` and `createEvent` already accept `date` — see `src/app/actions/periods.ts` and `src/app/actions/events.ts`.)

- [ ] **Step 6: Style the new period header in `globals.css`**

Replace the existing period rules — `.period-head { … }`, `.expander { … }`, `.period-title { … }`, `.period-title h2 { … }` (lines ~58-61) — with:

```css
.period-head { display: flex; align-items: center; gap: 10px; }
.period-chevron { color: var(--muted); font-size: 13px; }
.period-title { margin: 0; font-size: 18px; }
.period-head-spacer { flex: 1; }
.period-date { font-size: 12px; color: var(--muted); background: var(--bg); border: 1px solid var(--border); border-radius: 999px; padding: 2px 8px; }
.period-desc { margin: 6px 0 0; font-size: 14px; }
```

- [ ] **Step 7: Run the test, verify it passes**

Run: `npm test -- tests/components/PeriodCard.test.tsx`
Expected: PASS (all six `it` blocks).

- [ ] **Step 8: Visually verify** — `npm run dev`, open a timeline:
  - Clicking anywhere on a period card expands/collapses it (chevron flips ▸/▾).
  - The Edit button (top-right) opens the drawer pre-filled with name/description/date and does NOT toggle the card.
  - Clicking an event row or "+ Add Event" inside an expanded card does NOT collapse it.
  - The period date shows as a pill next to the title.

- [ ] **Step 9: Commit**

```bash
git add src/components/PeriodCard.tsx src/components/PeriodListClient.tsx src/app/timelines/[id]/page.tsx src/app/globals.css tests/components/PeriodCard.test.tsx
git commit -m "feat: redesign period card with click-to-expand and edit drawer with date"
```

---

### Task 10: Date field on the "Add Period" drawer

**Requests:** Period Cards #4 (period creation date).

**Files:**
- Modify: `src/components/AddPeriodButton.tsx`
- Modify: `src/app/timelines/[id]/page.tsx`
- Test: `tests/components/AddPeriodButton.test.tsx` (create)

- [ ] **Step 1: Write a failing test** — create `tests/components/AddPeriodButton.test.tsx`:

```tsx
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
```

- [ ] **Step 2: Run the test, verify it fails**

Run: `npm test -- tests/components/AddPeriodButton.test.tsx`
Expected: FAIL — there is no Date field and `onAddPeriod` is called without `date`.

- [ ] **Step 3: Add the Date field + widen the prop type in `AddPeriodButton.tsx`**

Change the prop type and the drawer `fields`/`onSubmit`:

```tsx
export function AddPeriodButton({
  onAddPeriod,
}: {
  onAddPeriod: (input: { name: string; description: string; date: string }) => Promise<void>;
}) {
```

```tsx
        fields={[
          { name: "name", label: "Name", value: "" },
          { name: "description", label: "Description", value: "", multiline: true },
          { name: "date", label: "Date", value: "", placeholder: "e.g. 1242 IC" },
        ]}
        onSubmit={async (v) => {
          await onAddPeriod({ name: v.name, description: v.description, date: v.date });
          setOpen(false);
          router.refresh();
        }}
```

- [ ] **Step 4: Thread `date` through `onAddPeriod` in `src/app/timelines/[id]/page.tsx`**

Replace the `onAddPeriod` inner function with:

```tsx
  async function onAddPeriod(input: { name: string; description: string; date: string }) {
    "use server";
    await createPeriod({ timelineId: id, name: input.name, description: input.description, date: input.date });
  }
```

- [ ] **Step 5: Run the test, verify it passes**

Run: `npm test -- tests/components/AddPeriodButton.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/AddPeriodButton.tsx src/app/timelines/[id]/page.tsx tests/components/AddPeriodButton.test.tsx
git commit -m "feat: add date field to the Add Period drawer"
```

---

### Task 11: Event date pill display on the event card

**Requests:** Event Cards #3 (event date floated right).

**Files:**
- Modify: `src/app/globals.css`
- Test: `tests/components/EventCard.test.tsx`

The card already receives and renders `event.date` (from Task 4). This task styles it as a right-aligned pill and adds an assertion that it shows.

- [ ] **Step 1: Add a failing test** — append to `tests/components/EventCard.test.tsx`:

```tsx
  it("shows the event date when present", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: null, date: "Year 400" }} />,
    );
    expect(screen.getByText("Year 400")).toBeInTheDocument();
  });
```

- [ ] **Step 2: Run the test, verify it passes or fails**

Run: `npm test -- tests/components/EventCard.test.tsx`
Expected: PASS already (the date span renders from Task 4). If it passes, this confirms the display wiring; proceed to styling. (This is a guard test — it locks in that the date renders.)

- [ ] **Step 3: Restyle `.event-date` as a right-aligned pill in `globals.css`**

Replace the `.event-date { … }` rule (added in Task 4) with:

```css
.event-date { margin-left: auto; font-size: 12px; color: var(--muted); background: var(--surface); border: 1px solid var(--border); border-radius: 999px; padding: 2px 8px; }
```

> `margin-left: auto` inside the `.event-row` flex container floats the date to the right of the title, matching the request.

- [ ] **Step 4: Run the test, verify it still passes**

Run: `npm test -- tests/components/EventCard.test.tsx`
Expected: PASS.

- [ ] **Step 5: Visually verify** — inside an expanded period, an event with a date shows the date as a pill floated to the right of its title.

- [ ] **Step 6: Commit**

```bash
git add src/app/globals.css tests/components/EventCard.test.tsx
git commit -m "feat: show event date as a right-aligned pill"
```

---

### Task 12: Settable event date on the Event page

**Requests:** Event Cards #3 / General #4 (event date is settable).

**Files:**
- Modify: `src/components/EventHeader.tsx`
- Modify: `src/app/events/[id]/page.tsx`
- Test: `tests/components/EventHeader.test.tsx` (create)

- [ ] **Step 1: Write a failing test** — create `tests/components/EventHeader.test.tsx`:

```tsx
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
```

- [ ] **Step 2: Run the test, verify it fails**

Run: `npm test -- tests/components/EventHeader.test.tsx`
Expected: FAIL — `EventHeader` does not yet accept a `date` prop (TypeScript/render error or missing text).

- [ ] **Step 3: Add the date prop + inline editor in `EventHeader.tsx`**

Add `date` to the props and a third `InlineEditableText` saving via `updateEvent`:

```tsx
export function EventHeader({
  eventId,
  name,
  description,
  date,
}: {
  eventId: string;
  name: string;
  description: string | null;
  date: string | null;
}) {
  const router = useRouter();
  return (
    <header className="timeline-header">
      <InlineEditableText
        as="h1"
        ariaLabel="Event name"
        value={name}
        onSave={async (next) => {
          await updateEvent(eventId, { name: next });
          router.refresh();
        }}
      />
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
    </header>
  );
}
```

- [ ] **Step 4: Pass `date` from the Event page** in `src/app/events/[id]/page.tsx`

Change the `<EventHeader … />` usage to include the date:

```tsx
      <EventHeader eventId={id} name={event.name} description={event.description} date={event.date} />
```

(`event` comes from `prisma.event.findUnique`, which already includes the `date` column.)

- [ ] **Step 5: Run the test, verify it passes**

Run: `npm test -- tests/components/EventHeader.test.tsx`
Expected: PASS.

- [ ] **Step 6: Visually verify** — on an event page, a third line under the description shows the date (or "Add a date…" placeholder); clicking it lets you edit and it persists after refresh.

- [ ] **Step 7: Commit**

```bash
git add src/components/EventHeader.tsx src/app/events/[id]/page.tsx tests/components/EventHeader.test.tsx
git commit -m "feat: make event date settable on the event page"
```

---

### Task 13: Update the e2e smoke test for the new period interaction + dates, and final verification

**Files:**
- Modify: `e2e/smoke.spec.ts`

The Phase 2 redesign removed the "expand" button (the card is now click-to-expand) and added a Date field to the Add Period / Add Event drawers. The smoke test must follow the new interaction and exercise a date.

- [ ] **Step 1: Update `e2e/smoke.spec.ts`**

Replace the "Add a period" and "Expand and add an event" sections with:

```ts
  // Add a period (with a date)
  await page.getByRole("button", { name: "+ Add Period" }).click();
  await page.getByLabel("Name").fill("The Long War");
  await page.getByLabel("Date").fill("Year 400");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The Long War")).toBeVisible();
  await expect(page.getByText("Year 400")).toBeVisible();

  // Expand the period by clicking the card, then add an event
  await page.getByText("The Long War").click();
  await page.getByRole("button", { name: "+ Add Event" }).click();
  await page.getByLabel("Name").fill("The Betrayal");
  await page.getByRole("button", { name: "Save" }).click();
```

The rest of the test (opening the event, adding a scene, writing the body) is unchanged — the event card is still reachable via `getByRole("link", { name: /The Betrayal/ })`.

- [ ] **Step 2: Run the e2e test, verify it passes**

Run: `npm run test:e2e`
Expected: PASS.

- [ ] **Step 3: Full verification gate**

Run, in order:
- `npm test` → all unit/component tests PASS
- `npm run lint` → no errors
- `npm run build` → build succeeds
- `npm run test:e2e` → PASS

- [ ] **Step 4: Commit**

```bash
git add e2e/smoke.spec.ts
git commit -m "test: update e2e smoke for click-to-expand periods and date fields"
```

---

## Final self-review checklist (run after all tasks)

- [ ] Every one of the 16 change requests maps to a task (see mapping below).
- [ ] No `InlineEditableText` remains inside `PeriodCard` (replaced by static text + edit drawer).
- [ ] `onUpdate` / `onAddEvent` / `onAddPeriod` signatures include `date` consistently across `PeriodCard`, `PeriodListClient`, `AddPeriodButton`, and the timeline page wrappers.
- [ ] `.card-clickable` / `.card-link` are used by timeline, event, scene, and period cards.
- [ ] `.btn-ghost:hover` exists once and covers Add Event, Add Scene, Edit script, and period Edit.

### Request → task mapping

| Request | Task |
|---------|------|
| Timeline List #1 | 1 |
| Period/General #1 (breadcrumb) | 2 |
| Period/General #2 (divider) | 3 |
| Period Cards #1 (drag handle) | 8 |
| Period Cards #2 (edit drawer) | 9 |
| Period Cards #3 (click-to-expand) | 9 |
| Period Cards #4 (period date) | 9 (edit) + 10 (create) |
| Event Cards #1 (clickable) | 4 |
| Event Cards #2 (description) | 4 |
| Event Cards #3 (event date) | 9 (create drawer) + 11 (display) + 12 (settable) |
| Event Cards #4 ("+ Add Event" hover) | 6 |
| Event Page #1 (scene clickable) | 5 |
| Event Page #2 (remove emoji) | 5 |
| Scene Page #1 ("Edit script" hover) | 6 |
| Scene Page #2 (markdown padding) | 6 |
