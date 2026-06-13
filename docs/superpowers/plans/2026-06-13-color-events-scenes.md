# Color for Events and Scenes — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let authors assign one of 12 named palette colors (or None) to Events and Scenes, tinting their card backgrounds; set on creation in the sidebar and editable via an on-page dropdown.

**Architecture:** A single palette module (`src/lib/colors.ts`) is the only source of hex values. The stored value is a palette *key* string (`color String?` on Event and Scene); `null` means None. The reusable `ColorSwatchGrid` renders the picker; it is embedded both in the creation drawer (`EditDrawer` color field) and in the on-page `ColorPicker` dropdown. Cards apply the tint via an inline `style` derived from the key. This replaces the dormant, never-surfaced `tone` field, which is removed from all three models.

**Tech Stack:** Next.js 16 (App Router, server actions), React 19, Prisma v6 + SQLite, Zod v4, Vitest + Testing Library, Playwright.

**Conventions to follow (already in this repo):**
- Server actions live in `src/app/actions/*.ts`, validate input with Zod schemas from `src/lib/validation.ts`, and call `revalidatePath`.
- Action tests set `process.env.DATABASE_URL = "file:./test.db"`, mock `next/cache`, and use `resetDb()` from `tests/helpers/db.ts`.
- Component tests use `@testing-library/react` + `userEvent`; the `@/` alias maps to `src/`.
- Run unit tests with `npm test` (runs `pretest` → `prisma migrate deploy` on `test.db`, then `vitest run`). Run a single file with `npx cross-env DATABASE_URL=file:./test.db vitest run <path>`.
- Conventional-commit messages (`feat:`, `test:`, `refactor:`…).

---

## Task 1: Replace `tone` with `color` in the database schema

**Files:**
- Modify: `prisma/schema.prisma:27` (Period), `:43` (Event), `:59` (Scene)
- Create: `prisma/migrations/<timestamp>_replace_tone_with_color/migration.sql` (generated)

- [ ] **Step 1: Edit the schema**

In `prisma/schema.prisma`, remove the `tone String?` line from the `Period` model. In the `Event` model, replace `tone String?` with `color String?`. In the `Scene` model, replace `tone String?` with `color String?`. Final field lists:

```prisma
model Period {
  id          String   @id @default(cuid())
  timelineId  String
  timeline    Timeline @relation(fields: [timelineId], references: [id], onDelete: Cascade)
  name        String
  description String?
  date        String?
  position    Float
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  events      Event[]

  @@index([timelineId])
}

model Event {
  id          String   @id @default(cuid())
  periodId    String
  period      Period   @relation(fields: [periodId], references: [id], onDelete: Cascade)
  name        String
  description String?
  date        String?
  position    Float
  color       String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  scenes      Scene[]

  @@index([periodId])
}

model Scene {
  id        String   @id @default(cuid())
  eventId   String
  event     Event    @relation(fields: [eventId], references: [id], onDelete: Cascade)
  title     String
  body      String   @default("")
  position  Float
  metadata  Json
  color     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([eventId])
}
```

- [ ] **Step 2: Create and apply the migration**

Run: `npm run db:migrate -- --name replace_tone_with_color`
Expected: Prisma creates a new folder under `prisma/migrations/`, applies it to the dev DB, and regenerates the client. (`tone` was never written, so dropping it loses no data.)

- [ ] **Step 3: Verify the generated SQL**

Open the new `prisma/migrations/<timestamp>_replace_tone_with_color/migration.sql`. Confirm it drops `tone` from all three tables and adds `color` to `Event` and `Scene` (SQLite does this via table rebuilds — long but expected).

- [ ] **Step 4: Regenerate test DB schema and confirm the suite still runs**

Run: `npm test`
Expected: `pretest` applies the new migration to `test.db`. Tests still referencing `toneSchema` (`tests/validation.test.ts`) will still pass for now — they don't touch the dropped columns. If any fail, stop and investigate before continuing.

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "feat: replace tone column with color on Event and Scene"
```

---

## Task 2: Palette module (`src/lib/colors.ts`)

**Files:**
- Create: `src/lib/colors.ts`
- Test: `tests/colors.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/colors.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { PALETTE, colorHex } from "@/lib/colors";

describe("PALETTE", () => {
  it("has 12 colors with unique keys and well-formed hex values", () => {
    expect(PALETTE).toHaveLength(12);
    const keys = PALETTE.map((c) => c.key);
    expect(new Set(keys).size).toBe(12);
    for (const c of PALETTE) {
      expect(c.hex).toMatch(/^#[0-9a-f]{6}$/);
      expect(c.name.length).toBeGreaterThan(0);
    }
  });
});

describe("colorHex", () => {
  it("returns the hex for a known key", () => {
    expect(colorHex("sky")).toBe("#a8d4f5");
  });
  it("returns undefined for null, undefined, or an unknown key", () => {
    expect(colorHex(null)).toBeUndefined();
    expect(colorHex(undefined)).toBeUndefined();
    expect(colorHex("chartreuse")).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/colors.test.ts`
Expected: FAIL — cannot find module `@/lib/colors`.

- [ ] **Step 3: Implement the palette module**

Create `src/lib/colors.ts`:

```ts
export type PaletteColor = { key: string; name: string; hex: string };

/** The fixed palette. This is the single source of truth for color hex values. */
export const PALETTE: PaletteColor[] = [
  { key: "rose", name: "Rose", hex: "#f9c2cb" },
  { key: "tangerine", name: "Tangerine", hex: "#fbcfa6" },
  { key: "gold", name: "Gold", hex: "#fbe39a" },
  { key: "citron", name: "Citron", hex: "#eef0a0" },
  { key: "lime", name: "Lime", hex: "#cfe89a" },
  { key: "emerald", name: "Emerald", hex: "#a8e0bb" },
  { key: "aqua", name: "Aqua", hex: "#a3e2da" },
  { key: "sky", name: "Sky", hex: "#a8d4f5" },
  { key: "indigo", name: "Indigo", hex: "#b9c0f4" },
  { key: "violet", name: "Violet", hex: "#d0bdf3" },
  { key: "magenta", name: "Magenta", hex: "#eebdec" },
  { key: "steel", name: "Steel", hex: "#c4ccd6" },
];

/** All valid palette keys, in display order. */
export const COLOR_KEYS = PALETTE.map((c) => c.key);

/** Resolve a stored key to its hex, or undefined for None / unknown. */
export function colorHex(key: string | null | undefined): string | undefined {
  if (!key) return undefined;
  return PALETTE.find((c) => c.key === key)?.hex;
}
```

- [ ] **Step 4: Run it to verify it passes**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/colors.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/colors.ts tests/colors.test.ts
git commit -m "feat: add fixed color palette module"
```

---

## Task 3: Swap `toneSchema` → `colorSchema` and thread color through server actions

This task changes validation and all three action files together so the suite never sees a dangling `toneSchema` import.

**Files:**
- Modify: `src/lib/validation.ts:3-4`
- Modify: `src/app/actions/events.ts`, `src/app/actions/scenes.ts`, `src/app/actions/periods.ts`
- Test: `tests/validation.test.ts`, `tests/actions/events.test.ts`, `tests/actions/scenes.test.ts`

- [ ] **Step 1: Rewrite the validation test**

Replace the `toneSchema` block in `tests/validation.test.ts` (keep the `requiredName` block) so the file reads:

```ts
import { describe, it, expect } from "vitest";
import { colorSchema, requiredName } from "@/lib/validation";

describe("colorSchema", () => {
  it("accepts a valid palette key and null", () => {
    expect(colorSchema.parse("sky")).toBe("sky");
    expect(colorSchema.parse(null)).toBeNull();
  });
  it("treats an empty string as None (null)", () => {
    expect(colorSchema.parse("")).toBeNull();
  });
  it("rejects an unknown color key", () => {
    expect(() => colorSchema.parse("chartreuse")).toThrow();
  });
});

describe("requiredName", () => {
  it("trims and rejects empty", () => {
    expect(requiredName.parse("  Hi  ")).toBe("Hi");
    expect(() => requiredName.parse("   ")).toThrow();
  });
});
```

- [ ] **Step 2: Add color assertions to the event action test**

In `tests/actions/events.test.ts`, add these tests inside the `describe("event actions", …)` block:

```ts
it("creates an event with a color and defaults to null", async () => {
  const withColor = await createEvent({ periodId, name: "A", color: "gold" });
  expect(withColor.color).toBe("gold");
  const without = await createEvent({ periodId, name: "B" });
  expect(without.color).toBeNull();
});

it("updates an event's color (and clears it with null)", async () => {
  const a = await createEvent({ periodId, name: "A", color: "sky" });
  const u = await updateEvent(a.id, { color: "rose" });
  expect(u.color).toBe("rose");
  const cleared = await updateEvent(a.id, { color: null });
  expect(cleared.color).toBeNull();
});
```

- [ ] **Step 3: Add color assertions to the scene action test**

In `tests/actions/scenes.test.ts`, add inside `describe("scene actions", …)`:

```ts
it("creates a scene with a color and updates it", async () => {
  const s = await createScene({ eventId, title: "A", color: "emerald" });
  expect(s.color).toBe("emerald");
  const u = await updateScene(s.id, { color: "violet" });
  expect(u.color).toBe("violet");
});
```

- [ ] **Step 4: Run the three test files to verify they fail**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/validation.test.ts tests/actions/events.test.ts tests/actions/scenes.test.ts`
Expected: FAIL — `colorSchema` is not exported; `createEvent`/`createScene` don't accept `color`.

- [ ] **Step 5: Update `validation.ts`**

In `src/lib/validation.ts`, replace the tone lines (3-4) with:

```ts
import { z } from "zod";
import { COLOR_KEYS } from "@/lib/colors";

/** A palette color key, or null (None). Empty string is coerced to null. */
export const colorSchema = z.preprocess(
  (v) => (v === "" ? null : v),
  z.enum(COLOR_KEYS as [string, ...string[]]).nullable(),
);
```

(Keep the existing `requiredName` and `optionalText` exports below it.)

- [ ] **Step 6: Update `events.ts`**

In `src/app/actions/events.ts`: change the import on line 6 to `import { requiredName, optionalText, colorSchema } from "@/lib/validation";`. Add `color` to both schemas and signatures:

```ts
const createSchema = z.object({
  periodId: z.string(),
  name: requiredName,
  description: optionalText.optional().default(null),
  date: optionalText.optional().default(null),
  color: colorSchema.optional().default(null),
});

const updateSchema = z.object({
  name: requiredName.optional(),
  description: optionalText.optional(),
  date: optionalText.optional(),
  color: colorSchema.optional(),
});
```

Update `createEvent`'s input type to add `color?: string | null;` and `updateEvent`'s input type to replace `tone?: …` with `color?: string | null;`. The bodies are unchanged — `createSchema.parse(input)` already yields `color`, and `prisma.event.create({ data: { ...data, position } })` / `prisma.event.update({ where: { id }, data })` persist it.

- [ ] **Step 7: Update `scenes.ts`**

In `src/app/actions/scenes.ts`: change the import on line 7 to `import { requiredName, colorSchema } from "@/lib/validation";`. Add `color` to both schemas:

```ts
const createSchema = z.object({
  eventId: z.string(),
  title: requiredName,
  body: z.string().optional().default(""),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
  color: colorSchema.optional().default(null),
});

const updateSchema = z.object({
  title: requiredName.optional(),
  body: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  color: colorSchema.optional(),
});
```

Add `color?: string | null;` to the `createScene` input type and replace `tone?: …` with `color?: string | null;` in `updateScene`'s input type. In `createScene`, add `color: data.color,` to the `prisma.scene.create({ data: { … } })` object (alongside `eventId`, `title`, `body`, `metadata`, `position`). `updateScene` already spreads `...rest`, which now carries `color`.

- [ ] **Step 8: Update `periods.ts` (drop tone)**

In `src/app/actions/periods.ts`: change the import on line 6 to `import { requiredName, optionalText } from "@/lib/validation";`. Remove the `tone: toneSchema.optional(),` line from `updateSchema`, and remove `tone?: "LIGHT" | "DARK" | null` from the `updatePeriod` input type so it reads `input: { name?: string; description?: string; date?: string }`.

- [ ] **Step 9: Run the three test files to verify they pass**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/validation.test.ts tests/actions/events.test.ts tests/actions/scenes.test.ts`
Expected: PASS

- [ ] **Step 10: Commit**

```bash
git add src/lib/validation.ts src/app/actions tests/validation.test.ts tests/actions/events.test.ts tests/actions/scenes.test.ts
git commit -m "feat: thread color through event and scene actions, drop tone"
```

---

## Task 4: `ColorSwatchGrid` component

**Files:**
- Create: `src/components/ColorSwatchGrid.tsx`
- Test: `tests/components/ColorSwatchGrid.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `tests/components/ColorSwatchGrid.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ColorSwatchGrid } from "@/components/ColorSwatchGrid";

describe("ColorSwatchGrid", () => {
  it("renders a None option plus every palette color (13 radios)", () => {
    render(<ColorSwatchGrid value={null} onChange={vi.fn()} />);
    expect(screen.getAllByRole("radio")).toHaveLength(13);
    expect(screen.getByRole("radio", { name: "None" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Sky" })).toBeInTheDocument();
  });

  it("marks the selected color as checked", () => {
    render(<ColorSwatchGrid value="sky" onChange={vi.fn()} />);
    expect(screen.getByRole("radio", { name: "Sky" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "None" })).not.toBeChecked();
  });

  it("calls onChange with the key when a swatch is clicked", async () => {
    const onChange = vi.fn();
    render(<ColorSwatchGrid value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Gold" }));
    expect(onChange).toHaveBeenCalledWith("gold");
  });

  it("calls onChange with null when None is clicked", async () => {
    const onChange = vi.fn();
    render(<ColorSwatchGrid value="sky" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "None" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/ColorSwatchGrid.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the component**

Create `src/components/ColorSwatchGrid.tsx`:

```tsx
"use client";

import { PALETTE } from "@/lib/colors";

export function ColorSwatchGrid({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <div className="color-grid" role="radiogroup" aria-label="Color">
      <button
        type="button"
        role="radio"
        aria-checked={!value}
        aria-label="None"
        className={`color-cell${!value ? " sel" : ""}`}
        onClick={() => onChange(null)}
      >
        <span className="color-dot color-dot-none">∅</span>
        <span className="color-name">None</span>
      </button>
      {PALETTE.map((c) => (
        <button
          key={c.key}
          type="button"
          role="radio"
          aria-checked={value === c.key}
          aria-label={c.name}
          className={`color-cell${value === c.key ? " sel" : ""}`}
          onClick={() => onChange(c.key)}
        >
          <span className="color-dot" style={{ background: c.hex }} />
          <span className="color-name">{c.name}</span>
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Run it to verify it passes**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/ColorSwatchGrid.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/ColorSwatchGrid.tsx tests/components/ColorSwatchGrid.test.tsx
git commit -m "feat: add ColorSwatchGrid picker component"
```

---

## Task 5: `ColorPicker` on-page dropdown

**Files:**
- Create: `src/components/ColorPicker.tsx`
- Test: `tests/components/ColorPicker.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `tests/components/ColorPicker.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ColorPicker } from "@/components/ColorPicker";

describe("ColorPicker", () => {
  it("shows the current color name on the trigger and hides the grid until opened", () => {
    render(<ColorPicker value="sky" onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Sky/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Emerald" })).not.toBeInTheDocument();
  });

  it("opens the grid, applies a selection, and closes", async () => {
    const onChange = vi.fn();
    render(<ColorPicker value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button"));
    await userEvent.click(screen.getByRole("radio", { name: "Emerald" }));
    expect(onChange).toHaveBeenCalledWith("emerald");
    expect(screen.queryByRole("radio", { name: "Emerald" })).not.toBeInTheDocument();
  });

  it("closes on Escape without selecting", async () => {
    const onChange = vi.fn();
    render(<ColorPicker value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("radio", { name: "Sky" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("radio", { name: "Sky" })).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/ColorPicker.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the component**

Create `src/components/ColorPicker.tsx`:

```tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { PALETTE } from "@/lib/colors";
import { ColorSwatchGrid } from "./ColorSwatchGrid";

export function ColorPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = PALETTE.find((c) => c.key === value);

  return (
    <div className="color-anchor" ref={ref}>
      <button
        type="button"
        className="color-btn"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span
          className={`color-dot${current ? "" : " color-dot-none"}`}
          style={current ? { background: current.hex } : undefined}
        >
          {current ? "" : "∅"}
        </span>
        {current ? current.name : "Color"}
        <span className="color-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="color-menu">
          <ColorSwatchGrid
            value={value}
            onChange={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run it to verify it passes**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/ColorPicker.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/ColorPicker.tsx tests/components/ColorPicker.test.tsx
git commit -m "feat: add ColorPicker dropdown component"
```

---

## Task 6: Color field support in `EditDrawer`

**Files:**
- Modify: `src/components/EditDrawer.tsx:5-11` (type) and `:54-72` (field render)
- Test: `tests/components/EditDrawer.test.tsx`

- [ ] **Step 1: Add the failing test**

Append this test inside the `describe("EditDrawer", …)` block in `tests/components/EditDrawer.test.tsx`:

```tsx
it("renders a color field and submits the chosen key", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <EditDrawer
      open
      title="New Event"
      fields={[
        { name: "name", label: "Name", value: "" },
        { name: "color", label: "Color", value: "", type: "color" },
      ]}
      onSubmit={onSubmit}
      onClose={vi.fn()}
    />,
  );
  await userEvent.type(screen.getByLabelText("Name"), "The Founding");
  await userEvent.click(screen.getByRole("radio", { name: "Gold" }));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(onSubmit).toHaveBeenCalledWith({ name: "The Founding", color: "gold" });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/EditDrawer.test.tsx`
Expected: FAIL — `type: "color"` renders a text input, so no "Gold" radio exists.

- [ ] **Step 3: Implement color field support**

In `src/components/EditDrawer.tsx`, add the import at the top (after the React import):

```tsx
import { ColorSwatchGrid } from "./ColorSwatchGrid";
```

Extend the `DrawerField` type with a `type` discriminator:

```tsx
export type DrawerField = {
  name: string;
  label: string;
  value: string;
  multiline?: boolean;
  placeholder?: string;
  type?: "text" | "color";
};
```

Replace the field-render branch (the `{f.multiline ? (…) : (…)}` ternary inside the `fields.map`) so color is handled first:

```tsx
{f.type === "color" ? (
  <ColorSwatchGrid
    value={values[f.name] || null}
    onChange={(next) => setValues({ ...values, [f.name]: next ?? "" })}
  />
) : f.multiline ? (
  <textarea
    rows={4}
    placeholder={f.placeholder}
    value={values[f.name]}
    onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
  />
) : (
  <input
    placeholder={f.placeholder}
    value={values[f.name]}
    onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
  />
)}
```

(None selection stores `""`, which the action's `colorSchema` coerces to `null`.)

- [ ] **Step 4: Run it to verify it passes**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/EditDrawer.test.tsx`
Expected: PASS (all existing EditDrawer tests still pass too).

- [ ] **Step 5: Commit**

```bash
git add src/components/EditDrawer.tsx tests/components/EditDrawer.test.tsx
git commit -m "feat: support a color field type in EditDrawer"
```

---

## Task 7: Tint `EventCard` + select color on the timeline page

**Files:**
- Modify: `src/components/EventCard.tsx`
- Modify: `src/app/timelines/[id]/page.tsx:61` (event mapping)
- Test: `tests/components/EventCard.test.tsx`

- [ ] **Step 1: Update the EventCard test**

Rewrite `tests/components/EventCard.test.tsx` so every `event` object includes `color`, and add tint tests:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EventCard } from "@/components/EventCard";

describe("EventCard", () => {
  it("makes the whole event card a link including its description", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: "A long siege.", date: null, color: null }} />,
    );
    const link = screen.getByRole("link", { name: /First Siege/ });
    expect(link).toHaveAttribute("href", "/events/e1");
    expect(link).toHaveTextContent("A long siege.");
  });

  it("shows the event date when present", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: null, date: "Year 400", color: null }} />,
    );
    expect(screen.getByText("Year 400")).toBeInTheDocument();
  });

  it("tints the card background when a color is set", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: null, date: null, color: "sky" }} />,
    );
    expect(screen.getByRole("listitem").getAttribute("style")).toContain("#a8d4f5");
  });

  it("has no inline background when color is null", () => {
    render(
      <EventCard event={{ id: "e1", name: "First Siege", description: null, date: null, color: null }} />,
    );
    expect(screen.getByRole("listitem").getAttribute("style")).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/EventCard.test.tsx`
Expected: FAIL — `EventSummary` has no `color`; tint not applied.

- [ ] **Step 3: Implement the tint**

Rewrite `src/components/EventCard.tsx`:

```tsx
import Link from "next/link";
import { colorHex } from "@/lib/colors";

export type EventSummary = {
  id: string;
  name: string;
  description: string | null;
  date: string | null;
  color: string | null;
};

export function EventCard({ event }: { event: EventSummary }) {
  const bg = colorHex(event.color);
  return (
    <li className="event-card card-clickable" style={bg ? { background: bg } : undefined}>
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

- [ ] **Step 4: Feed `color` from the timeline page**

In `src/app/timelines/[id]/page.tsx`, update the event mapping (line 61) to include color:

```tsx
events: p.events.map((e) => ({
  id: e.id,
  name: e.name,
  description: e.description,
  date: e.date,
  color: e.color,
})),
```

(The existing `include: { events: … }` already selects all scalar fields, so `e.color` is present.)

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/EventCard.test.tsx tests/components/PeriodCard.test.tsx`
Expected: PASS. (PeriodCard.test still passes — its inline events lack `color`, but TypeScript errors don't fail Vitest; we fix those constructions in Task 9.)

- [ ] **Step 6: Commit**

```bash
git add src/components/EventCard.tsx src/app/timelines/[id]/page.tsx tests/components/EventCard.test.tsx
git commit -m "feat: tint event cards with their color"
```

---

## Task 8: Tint `SceneCard` + select color on the event page

**Files:**
- Modify: `src/components/SceneCard.tsx`
- Modify: `src/app/events/[id]/page.tsx:15` (scene select)
- Test: `tests/components/SceneCard.test.tsx`

- [ ] **Step 1: Update the SceneCard test**

Rewrite `tests/components/SceneCard.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SceneCard } from "@/components/SceneCard";

describe("SceneCard", () => {
  it("links to the scene page with a plain title (no emoji)", () => {
    render(<SceneCard scene={{ id: "s1", title: "The last council", color: null }} />);
    const link = screen.getByRole("link", { name: /The last council/ });
    expect(link).toHaveAttribute("href", "/scenes/s1");
    expect(link).not.toHaveTextContent("🎭");
  });

  it("tints the card background when a color is set", () => {
    render(<SceneCard scene={{ id: "s1", title: "The last council", color: "emerald" }} />);
    expect(screen.getByRole("listitem").getAttribute("style")).toContain("#a8e0bb");
  });

  it("has no inline background when color is null", () => {
    render(<SceneCard scene={{ id: "s1", title: "The last council", color: null }} />);
    expect(screen.getByRole("listitem").getAttribute("style")).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/SceneCard.test.tsx`
Expected: FAIL — `scene` type has no `color`; tint not applied.

- [ ] **Step 3: Implement the tint**

Rewrite `src/components/SceneCard.tsx`:

```tsx
import Link from "next/link";
import { colorHex } from "@/lib/colors";

export function SceneCard({ scene }: { scene: { id: string; title: string; color: string | null } }) {
  const bg = colorHex(scene.color);
  return (
    <li className="card scene-card card-clickable" style={bg ? { background: bg } : undefined}>
      <Link href={`/scenes/${scene.id}`} className="card-link">
        <h3>{scene.title}</h3>
      </Link>
    </li>
  );
}
```

- [ ] **Step 4: Select `color` on the event page**

In `src/app/events/[id]/page.tsx`, update the scenes select (line 15):

```tsx
scenes: { orderBy: { position: "asc" }, select: { id: true, title: true, color: true } },
```

- [ ] **Step 5: Run it to verify it passes**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/SceneCard.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/SceneCard.tsx src/app/events/[id]/page.tsx tests/components/SceneCard.test.tsx
git commit -m "feat: tint scene cards with their color"
```

---

## Task 9: Add color to the "New Event" creation flow

Threads `color` from the New Event drawer → `PeriodCard` → `PeriodListClient` → timeline page server action → `createEvent`.

**Files:**
- Modify: `src/components/PeriodCard.tsx`
- Modify: `src/components/PeriodListClient.tsx:16` (prop type)
- Modify: `src/app/timelines/[id]/page.tsx:34-37` (`onAddEvent`)
- Test: `tests/components/PeriodCard.test.tsx`

- [ ] **Step 1: Update the PeriodCard test**

In `tests/components/PeriodCard.test.tsx`:

(a) Add `color: null` to both event objects in the `period` fixture:

```tsx
events: [
  { id: "e1", name: "First Siege", description: null, date: null, color: null },
  { id: "e2", name: "The Betrayal", description: null, date: null, color: null },
],
```

(b) Update the "adds an event with a date" assertion to expect a `color` field (None → `""`):

```tsx
expect(onAddEvent).toHaveBeenCalledWith("p1", {
  name: "Third Siege",
  description: "",
  date: "Year 401",
  color: "",
});
```

(c) Add a test that picks a color when adding an event:

```tsx
it("adds an event with a chosen color", async () => {
  const onAddEvent = vi.fn().mockResolvedValue(undefined);
  render(<PeriodCard period={period} onUpdate={vi.fn()} onAddEvent={onAddEvent} onDelete={vi.fn()} />);
  await userEvent.click(screen.getByText("The Long War")); // expand
  await userEvent.click(screen.getByRole("button", { name: "+ Add Event" }));
  await userEvent.type(screen.getByLabelText("Name"), "Fourth Siege");
  await userEvent.click(screen.getByRole("radio", { name: "Gold" }));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(onAddEvent).toHaveBeenCalledWith("p1", {
    name: "Fourth Siege",
    description: "",
    date: "",
    color: "gold",
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/PeriodCard.test.tsx`
Expected: FAIL — the drawer has no color field; `onAddEvent` is called without `color`.

- [ ] **Step 3: Update `PeriodCard.tsx`**

In `src/components/PeriodCard.tsx`:

(a) Widen the `onAddEvent` prop type to include color:

```tsx
onAddEvent: (
  periodId: string,
  input: { name: string; description: string; date: string; color: string },
) => Promise<void>;
```

(b) Add a color field to the "New Event" drawer's `fields` array (after the date field):

```tsx
{ name: "date", label: "Date", value: "", placeholder: "e.g. Spring" },
{ name: "color", label: "Color", value: "", type: "color" },
```

(c) Pass `color` through the New Event drawer's `onSubmit`:

```tsx
onSubmit={async (v) => {
  await onAddEvent(period.id, { name: v.name, description: v.description, date: v.date, color: v.color });
  setAdding(false);
  router.refresh();
}}
```

- [ ] **Step 4: Update `PeriodListClient.tsx`**

In `src/components/PeriodListClient.tsx`, widen the `onAddEvent` prop type (line 16) to match:

```tsx
onAddEvent: (
  periodId: string,
  input: { name: string; description: string; date: string; color: string },
) => Promise<void>;
```

- [ ] **Step 5: Update the timeline page server action**

In `src/app/timelines/[id]/page.tsx`, update `onAddEvent` (lines 34-37):

```tsx
async function onAddEvent(
  periodId: string,
  input: { name: string; description: string; date: string; color: string },
) {
  "use server";
  await createEvent({
    periodId,
    name: input.name,
    description: input.description,
    date: input.date,
    color: input.color,
  });
}
```

- [ ] **Step 6: Run it to verify it passes**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/PeriodCard.test.tsx`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/components/PeriodCard.tsx src/components/PeriodListClient.tsx src/app/timelines/[id]/page.tsx tests/components/PeriodCard.test.tsx
git commit -m "feat: choose a color when adding an event"
```

---

## Task 10: Add color to the "New Scene" creation flow

**Files:**
- Modify: `src/components/AddSceneButton.tsx`
- Modify: `src/app/events/[id]/page.tsx:23-26` (`onAddScene`)
- Test: `tests/components/AddSceneButton.test.tsx` (create)

- [ ] **Step 1: Write the failing test**

Create `tests/components/AddSceneButton.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddSceneButton } from "@/components/AddSceneButton";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("AddSceneButton", () => {
  it("adds a scene with a title and chosen color", async () => {
    const onAddScene = vi.fn().mockResolvedValue(undefined);
    render(<AddSceneButton onAddScene={onAddScene} />);
    await userEvent.click(screen.getByRole("button", { name: "+ Add Scene" }));
    await userEvent.type(screen.getByLabelText("Title"), "The last council");
    await userEvent.click(screen.getByRole("radio", { name: "Aqua" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAddScene).toHaveBeenCalledWith({ title: "The last council", color: "aqua" });
  });

  it("defaults color to None (empty string)", async () => {
    const onAddScene = vi.fn().mockResolvedValue(undefined);
    render(<AddSceneButton onAddScene={onAddScene} />);
    await userEvent.click(screen.getByRole("button", { name: "+ Add Scene" }));
    await userEvent.type(screen.getByLabelText("Title"), "Quiet scene");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAddScene).toHaveBeenCalledWith({ title: "Quiet scene", color: "" });
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/AddSceneButton.test.tsx`
Expected: FAIL — no color field; `onAddScene` called with `{ title }` only.

- [ ] **Step 3: Update `AddSceneButton.tsx`**

Rewrite `src/components/AddSceneButton.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EditDrawer } from "./EditDrawer";

export function AddSceneButton({
  onAddScene,
}: {
  onAddScene: (input: { title: string; color: string }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>
        + Add Scene
      </button>
      <EditDrawer
        open={open}
        title="New Scene"
        fields={[
          { name: "title", label: "Title", value: "" },
          { name: "color", label: "Color", value: "", type: "color" },
        ]}
        onSubmit={async (v) => {
          await onAddScene({ title: v.title, color: v.color });
          setOpen(false);
          router.refresh();
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
```

- [ ] **Step 4: Update the event page server action**

In `src/app/events/[id]/page.tsx`, update `onAddScene` (lines 23-26):

```tsx
async function onAddScene(input: { title: string; color: string }) {
  "use server";
  await createScene({ eventId: id, title: input.title, color: input.color });
}
```

- [ ] **Step 5: Run it to verify it passes**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/AddSceneButton.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/AddSceneButton.tsx src/app/events/[id]/page.tsx tests/components/AddSceneButton.test.tsx
git commit -m "feat: choose a color when adding a scene"
```

---

## Task 11: Edit an Event's color from its page (`EventHeader`)

**Files:**
- Modify: `src/components/EventHeader.tsx`
- Modify: `src/app/events/[id]/page.tsx:31-37` (pass `color`)
- Test: `tests/components/EventHeader.test.tsx`

- [ ] **Step 1: Update the EventHeader test**

In `tests/components/EventHeader.test.tsx`:

(a) Add `updateEvent` to the imported mocks (it's already mocked in `vi.mock`; add it to the import line):

```tsx
import { deleteEvent, updateEvent } from "@/app/actions/events";
```

(b) Add `color={null}` to all three existing `render(<EventHeader … />)` calls (e.g. `… date="Year 400" color={null} />`).

(c) Add a test for changing color:

```tsx
it("updates the color when a swatch is chosen from the header picker", async () => {
  render(<EventHeader eventId="e1" timelineId="t1" name="The Betrayal" description={null} date={null} color={null} />);
  await userEvent.click(screen.getByRole("button", { name: /Color/ }));
  await userEvent.click(screen.getByRole("radio", { name: "Sky" }));
  expect(updateEvent).toHaveBeenCalledWith("e1", { color: "sky" });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/EventHeader.test.tsx`
Expected: FAIL — `EventHeader` has no `color` prop / no picker.

- [ ] **Step 3: Update `EventHeader.tsx`**

In `src/components/EventHeader.tsx`:

(a) Add the import:

```tsx
import { ColorPicker } from "./ColorPicker";
```

(b) Add `color` to the props type and signature:

```tsx
export function EventHeader({
  eventId,
  timelineId,
  name,
  description,
  date,
  color,
}: {
  eventId: string;
  timelineId: string;
  name: string;
  description: string | null;
  date: string | null;
  color: string | null;
}) {
```

(c) Add the `ColorPicker` into the `.header-titlebar`, between the name and the Delete button:

```tsx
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
  <ColorPicker
    value={color}
    onChange={async (next) => {
      await updateEvent(eventId, { color: next });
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
```

- [ ] **Step 4: Pass `color` from the event page**

In `src/app/events/[id]/page.tsx`, add `color={event.color}` to the `<EventHeader … />` props (the `findUnique` already returns the scalar `color`).

- [ ] **Step 5: Run it to verify it passes**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/EventHeader.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/EventHeader.tsx src/app/events/[id]/page.tsx tests/components/EventHeader.test.tsx
git commit -m "feat: edit an event's color from its header"
```

---

## Task 12: Edit a Scene's color from its page (`SceneView`)

**Files:**
- Modify: `src/components/SceneView.tsx`
- Modify: `src/app/scenes/[id]/page.tsx` (pass `color` + add `onSaveColor`)
- Test: `tests/components/SceneView.test.tsx`

- [ ] **Step 1: Update the SceneView test**

In `tests/components/SceneView.test.tsx`:

(a) Add `color: null` to the `scene` fixture:

```tsx
const scene = { id: "s1", title: "The last council", body: "**ALICE:** We are undone.", color: null };
```

(b) Add an `onSaveColor` mock to `setup` and pass it to `SceneView`:

```tsx
function setup(onDelete = vi.fn().mockResolvedValue(undefined)) {
  const onSaveColor = vi.fn().mockResolvedValue(undefined);
  render(
    <SceneView
      scene={scene}
      eventId="ev1"
      onSaveTitle={vi.fn().mockResolvedValue(undefined)}
      onSaveBody={vi.fn().mockResolvedValue(undefined)}
      onSaveColor={onSaveColor}
      onDelete={onDelete}
    />,
  );
  return { onDelete, onSaveColor };
}
```

(c) Update the two existing call sites that read `setup()`'s return: the delete test uses `const { onDelete } = setup();` instead of `const onDelete = setup();`. (The first two tests ignore the return and need no change.)

(d) Add a color test:

```tsx
it("saves a new color chosen from the scene picker", async () => {
  const { onSaveColor } = setup();
  await userEvent.click(screen.getByRole("button", { name: /Color/ }));
  await userEvent.click(screen.getByRole("radio", { name: "Rose" }));
  expect(onSaveColor).toHaveBeenCalledWith("rose");
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/SceneView.test.tsx`
Expected: FAIL — `SceneView` has no `onSaveColor` / no picker.

- [ ] **Step 3: Update `SceneView.tsx`**

In `src/components/SceneView.tsx`:

(a) Add the import:

```tsx
import { ColorPicker } from "./ColorPicker";
```

(b) Extend the props: add `color` to the `scene` shape and add an `onSaveColor` handler:

```tsx
export function SceneView({
  scene,
  eventId,
  onSaveTitle,
  onSaveBody,
  onSaveColor,
  onDelete,
}: {
  scene: { id: string; title: string; body: string; color: string | null };
  eventId: string;
  onSaveTitle: (title: string) => Promise<void>;
  onSaveBody: (body: string) => Promise<void>;
  onSaveColor: (color: string | null) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
```

(c) Add the `ColorPicker` into the `.scene-actions` row, before the Delete button:

```tsx
<div className="scene-actions">
  <ColorPicker
    value={scene.color}
    onChange={async (next) => {
      await onSaveColor(next);
      router.refresh();
    }}
  />
  <button
    type="button"
    className="btn-danger-ghost"
    aria-label="Delete scene"
    onClick={() => setConfirming(true)}
  >
    Delete
  </button>
  {!editing && (
    <button className="btn-ghost" onClick={() => setEditing(true)}>
      Edit script
    </button>
  )}
</div>
```

- [ ] **Step 4: Wire the scene page**

In `src/app/scenes/[id]/page.tsx`:

(a) Add the `onSaveColor` server action (after `onSaveBody`):

```tsx
async function onSaveColor(color: string | null) {
  "use server";
  await updateScene(id, { color });
}
```

(b) Pass `color` and `onSaveColor` to `SceneView`:

```tsx
<SceneView
  scene={{ id: scene.id, title: scene.title, body: scene.body, color: scene.color }}
  eventId={scene.eventId}
  onSaveTitle={onSaveTitle}
  onSaveBody={onSaveBody}
  onSaveColor={onSaveColor}
  onDelete={onDelete}
/>
```

- [ ] **Step 5: Run it to verify it passes**

Run: `npx cross-env DATABASE_URL=file:./test.db vitest run tests/components/SceneView.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/SceneView.tsx src/app/scenes/[id]/page.tsx tests/components/SceneView.test.tsx
git commit -m "feat: edit a scene's color from its page"
```

---

## Task 13: Styling (`globals.css`)

**Files:**
- Modify: `src/app/globals.css` (append)

- [ ] **Step 1: Append the color UI styles**

Add to the end of `src/app/globals.css`:

```css
/* Color picker */
.color-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
.color-cell { display: flex; flex-direction: column; align-items: center; gap: 3px; background: none; border: 0; padding: 4px 2px; border-radius: 8px; cursor: pointer; color: inherit; }
.color-cell:hover { background: var(--accent-soft); }
.color-dot { width: 30px; height: 30px; border-radius: 8px; border: 1px solid rgba(0,0,0,.10); display: inline-flex; align-items: center; justify-content: center; position: relative; }
.color-dot-none { background: var(--surface); color: var(--muted); font-size: 14px; }
.color-cell.sel .color-dot { box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--accent); }
.color-name { font-size: 10px; color: var(--muted); }

.color-anchor { position: relative; display: inline-block; }
.color-btn { display: inline-flex; align-items: center; gap: 7px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 5px 10px; font-size: 13px; cursor: pointer; color: var(--text); }
.color-btn:hover { border-color: var(--accent); }
.color-btn .color-dot { width: 16px; height: 16px; border-radius: 5px; }
.color-caret { color: var(--muted); font-size: 11px; }
.color-menu { position: absolute; top: calc(100% + 4px); left: 0; z-index: 40; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 10px; width: 215px; box-shadow: 0 10px 28px rgba(0,0,0,.14); }
```

- [ ] **Step 2: Visually verify in the dev app**

Run: `npm run dev`, open a timeline, expand a period, add an event and pick a color (swatch grid visible in the drawer); confirm the event card is tinted. Open the event, use the header **Color** button → grid dropdown; confirm it opens anchored to the button, applies, and closes. Repeat the dropdown check on a scene page. Stop the dev server when done.

- [ ] **Step 3: Commit**

```bash
git add src/app/globals.css
git commit -m "style: add color picker and swatch grid styles"
```

---

## Task 14: End-to-end coverage (Playwright)

**Files:**
- Create: `e2e/color.spec.ts`

- [ ] **Step 1: Write the e2e test**

Create `e2e/color.spec.ts`:

```ts
import { test, expect } from "@playwright/test";

// #fbe39a (Gold) and #a8d4f5 (Sky) as computed rgb.
const GOLD = "rgb(251, 227, 154)";
const SKY = "rgb(168, 212, 245)";

test("assign a color on create and change it from the event header", async ({ page }) => {
  await page.goto("/");

  // Timeline
  await page.getByRole("button", { name: "+ New Timeline" }).click();
  await page.getByLabel("Name").fill("Color World");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Color World" }).last().click();
  await page.waitForURL(/\/timelines\//);

  // Period
  await page.getByRole("button", { name: "+ Add Period" }).click();
  await page.getByLabel("Name").fill("The Age");
  await page.getByRole("button", { name: "Save" }).click();

  // Event with a Gold color
  await page.getByText("The Age").click(); // expand
  await page.getByRole("button", { name: "+ Add Event" }).click();
  await page.getByLabel("Name").fill("The Founding");
  await page.getByRole("radio", { name: "Gold" }).click();
  await page.getByRole("button", { name: "Save" }).click();

  const eventCard = page.locator(".event-card", { hasText: "The Founding" });
  await expect(eventCard).toHaveCSS("background-color", GOLD);

  // Open the event and change its color to Sky from the header picker
  await page.getByRole("link", { name: /The Founding/ }).click();
  await page.waitForURL(/\/events\//);
  await page.getByRole("button", { name: /Color|Gold/ }).click();
  await page.getByRole("radio", { name: "Sky" }).click();

  // Back on the timeline, re-expand, and confirm the tint changed
  await page.goBack();
  await page.waitForURL(/\/timelines\//);
  await page.getByText("The Age").click(); // expand
  await expect(page.locator(".event-card", { hasText: "The Founding" })).toHaveCSS(
    "background-color",
    SKY,
  );
});
```

- [ ] **Step 2: Run the e2e suite**

Run: `npm run test:e2e`
Expected: PASS (the existing smoke specs plus the new color spec). If Playwright needs the dev server, it is configured via `playwright.config`; the `pree2e:serve`/`e2e:serve` scripts apply migrations to `e2e.db`.

- [ ] **Step 3: Commit**

```bash
git add e2e/color.spec.ts
git commit -m "test: e2e color assign-on-create and edit-from-header"
```

---

## Task 15: Full verification sweep

- [ ] **Step 1: Run the whole unit suite**

Run: `npm test`
Expected: all files PASS, including the previously-untouched `tests/smoke.test.ts`, `tests/actions/periods.test.ts`, and `tests/actions/timelines.test.ts`.

- [ ] **Step 2: Type-check / build**

Run: `npm run build`
Expected: succeeds with no TypeScript errors (this catches any prop-type mismatch in pages/components touched above).

- [ ] **Step 3: Lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 4: Final e2e**

Run: `npm run test:e2e`
Expected: PASS.

If all four pass, the feature is complete.

---

## Self-Review Notes (for the implementer)

- **Spec coverage:** palette module (Task 2), schema/migration (Task 1), validation+actions (Task 3), picker grid (Task 4), dropdown (Task 5), drawer field (Task 6), card tints (Tasks 7-8), create flows (Tasks 9-10), edit flows (Tasks 11-12), styling (Task 13), tests at every layer + e2e (Task 14), full sweep (Task 15). Every spec section maps to a task.
- **Type consistency:** the stored value is always `string | null` (palette key or None). Drawer fields carry `""` for None; `colorSchema` coerces `""` → `null` at the action boundary. `colorHex()` returns `undefined` for None so cards render no inline background.
- **Build-green ordering:** producers and consumers of each new type change in the same task (e.g. `EventSummary.color` + the timeline-page mapping in Task 7), so `npm run build` only needs to fully pass at Task 15, while the unit suite stays green after every task.
```
