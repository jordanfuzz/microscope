# Microscope Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local, single-user web app for authoring a Microscope-style history — a Timeline → Period → Event → Scene hierarchy you navigate by zooming and edit with minimal friction.

**Architecture:** One Next.js (App Router) application in TypeScript serving both UI and backend via Server Actions. Data lives in SQLite accessed through Prisma. Server Components fetch for fast first loads; Server Actions mutate and revalidate. The app runs in a single Docker container with the SQLite file on a named volume.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Prisma + SQLite, Zod, @dnd-kit (drag/reorder), react-markdown + remark-gfm (Scene rendering/editing), Vitest + React Testing Library (unit/component), Playwright (e2e), Docker.

---

## Conventions

- **Package manager:** `npm`.
- **Test command:** `npm test` runs Vitest. `npm run test:e2e` runs Playwright.
- **IDs:** `cuid()` strings. Routes are flat by resource (`/timelines/[id]`, `/events/[id]`, `/scenes/[id]`).
- **Tone:** Prisma enums are unsupported on SQLite, so `tone` is a nullable `String?` validated to `"LIGHT" | "DARK"` by Zod. Not surfaced in the UI this pass.
- **Scene metadata:** Prisma `Json` type, defaulted to `{}` at the action boundary.
- **Ordering:** every child row has a `position: Float`. New items append; reordering and insert-between set the midpoint between neighbors. See Task 4.

---

## File Structure

```
microscope/
  prisma/
    schema.prisma              # Timeline, Period, Event, Scene models
    migrations/                # generated
  src/
    lib/
      prisma.ts                # PrismaClient singleton
      ordering.ts              # pure position math (Task 4)
      validation.ts            # shared Zod helpers (tone, id)
      breadcrumbs.ts           # walk relations -> breadcrumb trail
    app/
      layout.tsx               # root shell, global styles
      globals.css              # neutral light base + single accent
      page.tsx                 # landing: list timelines
      actions/
        timelines.ts           # CRUD server actions
        periods.ts             # CRUD + move
        events.ts              # CRUD + move
        scenes.ts             # CRUD + move
      timelines/[id]/page.tsx  # timeline view (periods + inline events)
      events/[id]/page.tsx     # event view (scene cards)
      scenes/[id]/page.tsx     # scene view (markdown play)
    components/
      EditDrawer.tsx           # reusable side-drawer form
      InlineEditableText.tsx   # click-to-edit text field
      Breadcrumbs.tsx
      TimelineList.tsx
      PeriodCard.tsx           # expandable; holds inline EventCard list
      EventCard.tsx
      SceneCard.tsx
      MarkdownEditor.tsx       # textarea + preview
      SortableList.tsx         # dnd-kit wrapper
      Toast.tsx                # error/success toasts
  tests/
    setup.ts                   # vitest setup (jsdom, test db reset)
    helpers/db.ts              # test Prisma client + reset
  e2e/
    smoke.spec.ts              # Playwright create->edit->read
  Dockerfile
  docker-compose.yml
  vitest.config.ts
  playwright.config.ts
```

---

## Task 1: Scaffold the Next.js app

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `.gitignore` (extend), `eslint.config.mjs`

- [ ] **Step 1: Scaffold with create-next-app**

Run in the repo root (the directory already contains `docs/` and `.git/`):

```bash
npx create-next-app@latest . --typescript --app --eslint --no-tailwind --src-dir --import-alias "@/*" --use-npm --no-turbopack
```

When prompted that the directory is not empty, choose to proceed (it only adds new files; our `docs/` and `.gitignore` remain). If it refuses, scaffold in a temp dir and copy `package.json`, `tsconfig.json`, `next.config.ts`, `src/`, `public/`, `eslint.config.mjs` over.

- [ ] **Step 2: Verify the dev server boots**

Run: `npm run dev`
Expected: server starts on `http://localhost:3000` with the default page. Stop it with Ctrl-C.

- [ ] **Step 3: Confirm `.gitignore` covers Next + env**

Ensure `.gitignore` contains these lines (append any missing — keep the existing `.superpowers/` and `node_modules/` entries):

```
/.next/
/out/
/build
.env
.env*.local
/prisma/*.db
/prisma/*.db-journal
/test-results/
/playwright-report/
```

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app"
```

---

## Task 2: Prisma schema, client, and first migration

**Files:**
- Create: `prisma/schema.prisma`, `src/lib/prisma.ts`, `.env`
- Modify: `package.json` (scripts)

- [ ] **Step 1: Install Prisma**

```bash
npm install prisma @prisma/client
npm install -D tsx
npx prisma init --datasource-provider sqlite
```

This creates `prisma/schema.prisma` and a `.env` with `DATABASE_URL`. Set `.env`:

```
DATABASE_URL="file:./dev.db"
```

- [ ] **Step 2: Write the schema**

Replace `prisma/schema.prisma` with:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model Timeline {
  id          String   @id @default(cuid())
  name        String
  description String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  periods     Period[]
}

model Period {
  id          String   @id @default(cuid())
  timelineId  String
  timeline    Timeline @relation(fields: [timelineId], references: [id], onDelete: Cascade)
  name        String
  description String?
  date        String?
  position    Float
  tone        String?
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
  tone        String?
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
  tone      String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([eventId])
}
```

- [ ] **Step 3: Create the migration**

Run: `npx prisma migrate dev --name init`
Expected: creates `prisma/migrations/<ts>_init/` and `prisma/dev.db`, prints "Your database is now in sync".

- [ ] **Step 4: Add the Prisma client singleton**

Create `src/lib/prisma.ts`:

```ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

- [ ] **Step 5: Add db scripts to package.json**

In `package.json` `"scripts"`, add:

```json
"db:migrate": "prisma migrate dev",
"db:reset": "prisma migrate reset --force",
"postinstall": "prisma generate"
```

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add Prisma schema, client, and initial migration"
```

---

## Task 3: Test tooling (Vitest + React Testing Library)

**Files:**
- Create: `vitest.config.ts`, `tests/setup.ts`, `tests/helpers/db.ts`
- Modify: `package.json` (scripts), install dev deps

- [ ] **Step 1: Install test deps**

```bash
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom
```

- [ ] **Step 2: Write `vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    globals: true,
    exclude: ["e2e/**", "node_modules/**"],
  },
  resolve: { alias: { "@": resolve(__dirname, "src") } },
});
```

- [ ] **Step 3: Write `tests/setup.ts`**

```ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => cleanup());
```

- [ ] **Step 4: Write the test DB helper**

Integration tests run against a separate SQLite file so they never touch `dev.db`. Create `tests/helpers/db.ts`:

```ts
import { PrismaClient } from "@prisma/client";

// Each test file points DATABASE_URL at a file-based test db via env.
export const testPrisma = new PrismaClient();

export async function resetDb() {
  // Delete in FK-safe order (children first).
  await testPrisma.scene.deleteMany();
  await testPrisma.event.deleteMany();
  await testPrisma.period.deleteMany();
  await testPrisma.timeline.deleteMany();
}
```

- [ ] **Step 5: Add test scripts and a pretest db push**

In `package.json` `"scripts"`, add:

```json
"test": "vitest run",
"test:watch": "vitest",
"pretest": "cross-env DATABASE_URL=file:./test.db prisma migrate deploy"
```

Install the helper: `npm install -D cross-env`. The integration tests set `process.env.DATABASE_URL` before importing Prisma; `pretest` ensures `test.db` has the schema.

- [ ] **Step 6: Add a smoke test to prove the runner works**

Create `tests/smoke.test.ts`:

```ts
import { describe, it, expect } from "vitest";

describe("test runner", () => {
  it("runs", () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 7: Run it**

Run: `npm test`
Expected: PASS, 1 test passed.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: set up Vitest + Testing Library"
```

---

## Task 4: Ordering logic (pure functions, TDD)

This is the riskiest pure logic — the "insert between" mechanic at the heart of Microscope. Build it first, fully tested, with no DB dependency.

**Files:**
- Create: `src/lib/ordering.ts`
- Test: `tests/ordering.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/ordering.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
  POSITION_STEP,
  appendPosition,
  insertPosition,
  needsRenormalize,
  renormalizePositions,
} from "@/lib/ordering";

describe("appendPosition", () => {
  it("returns POSITION_STEP for the first item", () => {
    expect(appendPosition(null)).toBe(POSITION_STEP);
  });
  it("returns one step past the current max", () => {
    expect(appendPosition(3000)).toBe(3000 + POSITION_STEP);
  });
});

describe("insertPosition", () => {
  it("returns the midpoint between two neighbors", () => {
    expect(insertPosition(1000, 2000)).toBe(1500);
  });
  it("inserts before the first item (after is null... before is null)", () => {
    expect(insertPosition(null, 1000)).toBe(1000 - POSITION_STEP);
  });
  it("appends when after is null", () => {
    expect(insertPosition(1000, null)).toBe(1000 + POSITION_STEP);
  });
  it("returns POSITION_STEP for an empty list", () => {
    expect(insertPosition(null, null)).toBe(POSITION_STEP);
  });
});

describe("needsRenormalize", () => {
  it("is false for well-spaced positions", () => {
    expect(needsRenormalize([1000, 2000, 3000])).toBe(false);
  });
  it("is true when any adjacent gap is below the minimum", () => {
    expect(needsRenormalize([1000, 1000.00001, 2000])).toBe(true);
  });
});

describe("renormalizePositions", () => {
  it("returns evenly spaced integer positions", () => {
    expect(renormalizePositions(3)).toEqual([1000, 2000, 3000]);
  });
  it("returns an empty array for zero items", () => {
    expect(renormalizePositions(0)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- ordering`
Expected: FAIL — cannot resolve `@/lib/ordering`.

- [ ] **Step 3: Implement `src/lib/ordering.ts`**

```ts
/** Default spacing between adjacent positions. */
export const POSITION_STEP = 1000;

/** Below this adjacent gap, float precision is at risk — renormalize. */
export const MIN_GAP = 0.0001;

/** Position for a new item appended to the end of a list. */
export function appendPosition(maxPosition: number | null): number {
  return maxPosition === null ? POSITION_STEP : maxPosition + POSITION_STEP;
}

/**
 * Position for an item inserted between two neighbors.
 * `before` is the position of the item above the slot (or null at the top);
 * `after` is the position of the item below the slot (or null at the bottom).
 */
export function insertPosition(
  before: number | null,
  after: number | null,
): number {
  if (before === null && after === null) return POSITION_STEP;
  if (before === null) return (after as number) - POSITION_STEP;
  if (after === null) return before + POSITION_STEP;
  return (before + after) / 2;
}

/** True when any adjacent pair in a sorted list is too close together. */
export function needsRenormalize(sortedPositions: number[]): boolean {
  for (let i = 1; i < sortedPositions.length; i++) {
    if (sortedPositions[i] - sortedPositions[i - 1] < MIN_GAP) return true;
  }
  return false;
}

/** Evenly spaced positions for `count` items, 1-indexed by step. */
export function renormalizePositions(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i + 1) * POSITION_STEP);
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- ordering`
Expected: PASS, all ordering tests green.

- [ ] **Step 5: Commit**

```bash
git add src/lib/ordering.ts tests/ordering.test.ts
git commit -m "feat: add position/ordering logic"
```

---

## Task 5: Shared validation helpers

**Files:**
- Create: `src/lib/validation.ts`
- Test: `tests/validation.test.ts`

- [ ] **Step 1: Install Zod**

```bash
npm install zod
```

- [ ] **Step 2: Write the failing test**

Create `tests/validation.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { toneSchema, requiredName } from "@/lib/validation";

describe("toneSchema", () => {
  it("accepts LIGHT, DARK, null", () => {
    expect(toneSchema.parse("LIGHT")).toBe("LIGHT");
    expect(toneSchema.parse("DARK")).toBe("DARK");
    expect(toneSchema.parse(null)).toBeNull();
  });
  it("rejects other strings", () => {
    expect(() => toneSchema.parse("GREY")).toThrow();
  });
});

describe("requiredName", () => {
  it("trims and rejects empty", () => {
    expect(requiredName.parse("  Hi  ")).toBe("Hi");
    expect(() => requiredName.parse("   ")).toThrow();
  });
});
```

- [ ] **Step 3: Run to verify failure**

Run: `npm test -- validation`
Expected: FAIL — cannot resolve `@/lib/validation`.

- [ ] **Step 4: Implement `src/lib/validation.ts`**

```ts
import { z } from "zod";

/** Tone is reserved in the schema but not surfaced in the UI yet. */
export const toneSchema = z.enum(["LIGHT", "DARK"]).nullable();

/** A required, trimmed, non-empty name. */
export const requiredName = z
  .string()
  .transform((s) => s.trim())
  .refine((s) => s.length > 0, { message: "Name is required" });

/** An optional, trimmed description; empty string becomes null. */
export const optionalText = z
  .string()
  .transform((s) => s.trim())
  .transform((s) => (s.length === 0 ? null : s))
  .nullable();
```

- [ ] **Step 5: Run to verify pass**

Run: `npm test -- validation`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/validation.ts tests/validation.test.ts
git commit -m "feat: add shared Zod validation helpers"
```

---

## Task 6: Timeline server actions (CRUD)

**Files:**
- Create: `src/app/actions/timelines.ts`
- Test: `tests/actions/timelines.test.ts`

- [ ] **Step 1: Write the failing integration test**

Create `tests/actions/timelines.test.ts`:

```ts
import { beforeAll, beforeEach, describe, it, expect, vi } from "vitest";

process.env.DATABASE_URL = "file:./test.db";
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { resetDb, testPrisma } from "../helpers/db";
import {
  createTimeline,
  updateTimeline,
  deleteTimeline,
} from "@/app/actions/timelines";

beforeEach(async () => {
  await resetDb();
});

describe("timeline actions", () => {
  it("creates a timeline with a trimmed name", async () => {
    const t = await createTimeline({ name: "  My World  ", description: "" });
    expect(t.name).toBe("My World");
    expect(t.description).toBeNull();
    const all = await testPrisma.timeline.findMany();
    expect(all).toHaveLength(1);
  });

  it("rejects an empty name", async () => {
    await expect(createTimeline({ name: "   " })).rejects.toThrow();
  });

  it("updates name and description", async () => {
    const t = await createTimeline({ name: "A" });
    const updated = await updateTimeline(t.id, { name: "B", description: "desc" });
    expect(updated.name).toBe("B");
    expect(updated.description).toBe("desc");
  });

  it("deletes a timeline", async () => {
    const t = await createTimeline({ name: "A" });
    await deleteTimeline(t.id);
    expect(await testPrisma.timeline.count()).toBe(0);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- timelines`
Expected: FAIL — cannot resolve `@/app/actions/timelines`.

- [ ] **Step 3: Implement `src/app/actions/timelines.ts`**

```ts
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requiredName, optionalText } from "@/lib/validation";

const createSchema = z.object({
  name: requiredName,
  description: optionalText.optional().default(null),
});

const updateSchema = z.object({
  name: requiredName.optional(),
  description: optionalText.optional(),
});

export async function createTimeline(input: { name: string; description?: string }) {
  const data = createSchema.parse(input);
  const timeline = await prisma.timeline.create({ data });
  revalidatePath("/");
  return timeline;
}

export async function updateTimeline(
  id: string,
  input: { name?: string; description?: string },
) {
  const data = updateSchema.parse(input);
  const timeline = await prisma.timeline.update({ where: { id }, data });
  revalidatePath("/");
  revalidatePath(`/timelines/${id}`);
  return timeline;
}

export async function deleteTimeline(id: string) {
  await prisma.timeline.delete({ where: { id } });
  revalidatePath("/");
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- timelines`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/actions/timelines.ts tests/actions/timelines.test.ts
git commit -m "feat: add timeline CRUD server actions"
```

---

## Task 7: Period server actions (CRUD + move)

**Files:**
- Create: `src/app/actions/periods.ts`
- Test: `tests/actions/periods.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/actions/periods.test.ts`:

```ts
import { beforeEach, describe, it, expect, vi } from "vitest";

process.env.DATABASE_URL = "file:./test.db";
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { resetDb, testPrisma } from "../helpers/db";
import { createTimeline } from "@/app/actions/timelines";
import { createPeriod, updatePeriod, deletePeriod, movePeriod } from "@/app/actions/periods";

let timelineId: string;

beforeEach(async () => {
  await resetDb();
  const t = await createTimeline({ name: "T" });
  timelineId = t.id;
});

describe("period actions", () => {
  it("appends periods with increasing positions", async () => {
    const a = await createPeriod({ timelineId, name: "A" });
    const b = await createPeriod({ timelineId, name: "B" });
    expect(b.position).toBeGreaterThan(a.position);
  });

  it("moves a period to the midpoint between two neighbors", async () => {
    const a = await createPeriod({ timelineId, name: "A" }); // 1000
    const b = await createPeriod({ timelineId, name: "B" }); // 2000
    const c = await createPeriod({ timelineId, name: "C" }); // 3000
    const moved = await movePeriod(c.id, { beforeId: a.id, afterId: b.id });
    expect(moved.position).toBe((a.position + b.position) / 2);
  });

  it("updates a period's fields", async () => {
    const a = await createPeriod({ timelineId, name: "A" });
    const u = await updatePeriod(a.id, { name: "A2", date: "Year 1" });
    expect(u.name).toBe("A2");
    expect(u.date).toBe("Year 1");
  });

  it("deletes a period", async () => {
    const a = await createPeriod({ timelineId, name: "A" });
    await deletePeriod(a.id);
    expect(await testPrisma.period.count()).toBe(0);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- periods`
Expected: FAIL — cannot resolve `@/app/actions/periods`.

- [ ] **Step 3: Implement `src/app/actions/periods.ts`**

```ts
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requiredName, optionalText, toneSchema } from "@/lib/validation";
import { appendPosition, insertPosition } from "@/lib/ordering";

const createSchema = z.object({
  timelineId: z.string(),
  name: requiredName,
  description: optionalText.optional().default(null),
  date: optionalText.optional().default(null),
});

const updateSchema = z.object({
  name: requiredName.optional(),
  description: optionalText.optional(),
  date: optionalText.optional(),
  tone: toneSchema.optional(),
});

async function nextPosition(timelineId: string): Promise<number> {
  const max = await prisma.period.aggregate({
    where: { timelineId },
    _max: { position: true },
  });
  return appendPosition(max._max.position);
}

export async function createPeriod(input: {
  timelineId: string;
  name: string;
  description?: string;
  date?: string;
}) {
  const data = createSchema.parse(input);
  const position = await nextPosition(data.timelineId);
  const period = await prisma.period.create({ data: { ...data, position } });
  revalidatePath(`/timelines/${data.timelineId}`);
  return period;
}

export async function updatePeriod(
  id: string,
  input: { name?: string; description?: string; date?: string; tone?: "LIGHT" | "DARK" | null },
) {
  const data = updateSchema.parse(input);
  const period = await prisma.period.update({ where: { id }, data });
  revalidatePath(`/timelines/${period.timelineId}`);
  return period;
}

export async function movePeriod(
  id: string,
  neighbors: { beforeId: string | null; afterId: string | null },
) {
  const [before, after] = await Promise.all([
    neighbors.beforeId
      ? prisma.period.findUnique({ where: { id: neighbors.beforeId } })
      : null,
    neighbors.afterId
      ? prisma.period.findUnique({ where: { id: neighbors.afterId } })
      : null,
  ]);
  const position = insertPosition(before?.position ?? null, after?.position ?? null);
  const period = await prisma.period.update({ where: { id }, data: { position } });
  revalidatePath(`/timelines/${period.timelineId}`);
  return period;
}

export async function deletePeriod(id: string) {
  const period = await prisma.period.delete({ where: { id } });
  revalidatePath(`/timelines/${period.timelineId}`);
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- periods`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/actions/periods.ts tests/actions/periods.test.ts
git commit -m "feat: add period CRUD + move server actions"
```

---

## Task 8: Event server actions (CRUD + move)

**Files:**
- Create: `src/app/actions/events.ts`
- Test: `tests/actions/events.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/actions/events.test.ts`:

```ts
import { beforeEach, describe, it, expect, vi } from "vitest";

process.env.DATABASE_URL = "file:./test.db";
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { resetDb, testPrisma } from "../helpers/db";
import { createTimeline } from "@/app/actions/timelines";
import { createPeriod } from "@/app/actions/periods";
import { createEvent, updateEvent, deleteEvent, moveEvent } from "@/app/actions/events";

let periodId: string;

beforeEach(async () => {
  await resetDb();
  const t = await createTimeline({ name: "T" });
  const p = await createPeriod({ timelineId: t.id, name: "P" });
  periodId = p.id;
});

describe("event actions", () => {
  it("appends events with increasing positions", async () => {
    const a = await createEvent({ periodId, name: "A" });
    const b = await createEvent({ periodId, name: "B" });
    expect(b.position).toBeGreaterThan(a.position);
  });

  it("moves an event to the midpoint between neighbors", async () => {
    const a = await createEvent({ periodId, name: "A" });
    const b = await createEvent({ periodId, name: "B" });
    const c = await createEvent({ periodId, name: "C" });
    const moved = await moveEvent(c.id, { beforeId: a.id, afterId: b.id });
    expect(moved.position).toBe((a.position + b.position) / 2);
  });

  it("updates and deletes", async () => {
    const a = await createEvent({ periodId, name: "A" });
    const u = await updateEvent(a.id, { name: "A2" });
    expect(u.name).toBe("A2");
    await deleteEvent(a.id);
    expect(await testPrisma.event.count()).toBe(0);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- events`
Expected: FAIL — cannot resolve `@/app/actions/events`.

- [ ] **Step 3: Implement `src/app/actions/events.ts`**

```ts
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requiredName, optionalText, toneSchema } from "@/lib/validation";
import { appendPosition, insertPosition } from "@/lib/ordering";

const createSchema = z.object({
  periodId: z.string(),
  name: requiredName,
  description: optionalText.optional().default(null),
  date: optionalText.optional().default(null),
});

const updateSchema = z.object({
  name: requiredName.optional(),
  description: optionalText.optional(),
  date: optionalText.optional(),
  tone: toneSchema.optional(),
});

/** Resolve the owning timeline id so we can revalidate the timeline page. */
async function timelineIdForPeriod(periodId: string): Promise<string> {
  const period = await prisma.period.findUniqueOrThrow({
    where: { id: periodId },
    select: { timelineId: true },
  });
  return period.timelineId;
}

export async function createEvent(input: {
  periodId: string;
  name: string;
  description?: string;
  date?: string;
}) {
  const data = createSchema.parse(input);
  const max = await prisma.event.aggregate({
    where: { periodId: data.periodId },
    _max: { position: true },
  });
  const position = appendPosition(max._max.position);
  const event = await prisma.event.create({ data: { ...data, position } });
  const timelineId = await timelineIdForPeriod(data.periodId);
  revalidatePath(`/timelines/${timelineId}`);
  return event;
}

export async function updateEvent(
  id: string,
  input: { name?: string; description?: string; date?: string; tone?: "LIGHT" | "DARK" | null },
) {
  const data = updateSchema.parse(input);
  const event = await prisma.event.update({ where: { id }, data });
  revalidatePath(`/events/${id}`);
  return event;
}

export async function moveEvent(
  id: string,
  neighbors: { beforeId: string | null; afterId: string | null },
) {
  const [before, after] = await Promise.all([
    neighbors.beforeId
      ? prisma.event.findUnique({ where: { id: neighbors.beforeId } })
      : null,
    neighbors.afterId
      ? prisma.event.findUnique({ where: { id: neighbors.afterId } })
      : null,
  ]);
  const position = insertPosition(before?.position ?? null, after?.position ?? null);
  const event = await prisma.event.update({ where: { id }, data: { position } });
  const timelineId = await timelineIdForPeriod(event.periodId);
  revalidatePath(`/timelines/${timelineId}`);
  return event;
}

export async function deleteEvent(id: string) {
  await prisma.event.delete({ where: { id } });
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- events`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/actions/events.ts tests/actions/events.test.ts
git commit -m "feat: add event CRUD + move server actions"
```

---

## Task 9: Scene server actions (CRUD + move)

**Files:**
- Create: `src/app/actions/scenes.ts`
- Test: `tests/actions/scenes.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/actions/scenes.test.ts`:

```ts
import { beforeEach, describe, it, expect, vi } from "vitest";

process.env.DATABASE_URL = "file:./test.db";
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { resetDb, testPrisma } from "../helpers/db";
import { createTimeline } from "@/app/actions/timelines";
import { createPeriod } from "@/app/actions/periods";
import { createEvent } from "@/app/actions/events";
import { createScene, updateScene, deleteScene, moveScene } from "@/app/actions/scenes";

let eventId: string;

beforeEach(async () => {
  await resetDb();
  const t = await createTimeline({ name: "T" });
  const p = await createPeriod({ timelineId: t.id, name: "P" });
  const e = await createEvent({ periodId: p.id, name: "E" });
  eventId = e.id;
});

describe("scene actions", () => {
  it("creates a scene with default empty body and metadata", async () => {
    const s = await createScene({ eventId, title: "Opening" });
    expect(s.title).toBe("Opening");
    expect(s.body).toBe("");
    expect(s.metadata).toEqual({});
  });

  it("appends scenes with increasing positions", async () => {
    const a = await createScene({ eventId, title: "A" });
    const b = await createScene({ eventId, title: "B" });
    expect(b.position).toBeGreaterThan(a.position);
  });

  it("updates the markdown body and metadata", async () => {
    const s = await createScene({ eventId, title: "A" });
    const u = await updateScene(s.id, { body: "# Scene\n\nALICE: Hi.", metadata: { mood: "tense" } });
    expect(u.body).toContain("ALICE: Hi.");
    expect(u.metadata).toEqual({ mood: "tense" });
  });

  it("moves a scene to the midpoint between neighbors", async () => {
    const a = await createScene({ eventId, title: "A" });
    const b = await createScene({ eventId, title: "B" });
    const c = await createScene({ eventId, title: "C" });
    const moved = await moveScene(c.id, { beforeId: a.id, afterId: b.id });
    expect(moved.position).toBe((a.position + b.position) / 2);
  });

  it("deletes a scene", async () => {
    const s = await createScene({ eventId, title: "A" });
    await deleteScene(s.id);
    expect(await testPrisma.scene.count()).toBe(0);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- scenes`
Expected: FAIL — cannot resolve `@/app/actions/scenes`.

- [ ] **Step 3: Implement `src/app/actions/scenes.ts`**

```ts
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requiredName, toneSchema } from "@/lib/validation";
import { appendPosition, insertPosition } from "@/lib/ordering";

const createSchema = z.object({
  eventId: z.string(),
  title: requiredName,
  body: z.string().optional().default(""),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
});

const updateSchema = z.object({
  title: requiredName.optional(),
  body: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  tone: toneSchema.optional(),
});

export async function createScene(input: {
  eventId: string;
  title: string;
  body?: string;
  metadata?: Record<string, unknown>;
}) {
  const data = createSchema.parse(input);
  const max = await prisma.scene.aggregate({
    where: { eventId: data.eventId },
    _max: { position: true },
  });
  const position = appendPosition(max._max.position);
  const scene = await prisma.scene.create({
    data: {
      eventId: data.eventId,
      title: data.title,
      body: data.body,
      metadata: data.metadata,
      position,
    },
  });
  revalidatePath(`/events/${data.eventId}`);
  return scene;
}

export async function updateScene(
  id: string,
  input: {
    title?: string;
    body?: string;
    metadata?: Record<string, unknown>;
    tone?: "LIGHT" | "DARK" | null;
  },
) {
  const data = updateSchema.parse(input);
  const scene = await prisma.scene.update({ where: { id }, data });
  revalidatePath(`/scenes/${id}`);
  revalidatePath(`/events/${scene.eventId}`);
  return scene;
}

export async function moveScene(
  id: string,
  neighbors: { beforeId: string | null; afterId: string | null },
) {
  const [before, after] = await Promise.all([
    neighbors.beforeId
      ? prisma.scene.findUnique({ where: { id: neighbors.beforeId } })
      : null,
    neighbors.afterId
      ? prisma.scene.findUnique({ where: { id: neighbors.afterId } })
      : null,
  ]);
  const position = insertPosition(before?.position ?? null, after?.position ?? null);
  const scene = await prisma.scene.update({ where: { id }, data: { position } });
  revalidatePath(`/events/${scene.eventId}`);
  return scene;
}

export async function deleteScene(id: string) {
  const scene = await prisma.scene.delete({ where: { id } });
  revalidatePath(`/events/${scene.eventId}`);
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- scenes`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/actions/scenes.ts tests/actions/scenes.test.ts
git commit -m "feat: add scene CRUD + move server actions"
```

---

## Task 10: Breadcrumb helper

**Files:**
- Create: `src/lib/breadcrumbs.ts`
- Test: `tests/breadcrumbs.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/breadcrumbs.test.ts`:

```ts
import { beforeEach, describe, it, expect } from "vitest";

process.env.DATABASE_URL = "file:./test.db";

import { resetDb, testPrisma } from "./helpers/db";
import { breadcrumbsForEvent, breadcrumbsForScene } from "@/lib/breadcrumbs";

let ids: { timelineId: string; periodId: string; eventId: string; sceneId: string };

beforeEach(async () => {
  await resetDb();
  const t = await testPrisma.timeline.create({ data: { name: "World" } });
  const p = await testPrisma.period.create({ data: { timelineId: t.id, name: "Period", position: 1000 } });
  const e = await testPrisma.event.create({ data: { periodId: p.id, name: "Event", position: 1000 } });
  const s = await testPrisma.scene.create({ data: { eventId: e.id, title: "Scene", position: 1000, metadata: {} } });
  ids = { timelineId: t.id, periodId: p.id, eventId: e.id, sceneId: s.id };
});

describe("breadcrumbs", () => {
  it("builds the trail for an event", async () => {
    const trail = await breadcrumbsForEvent(ids.eventId);
    expect(trail.map((c) => c.label)).toEqual(["World", "Event"]);
    expect(trail[0].href).toBe(`/timelines/${ids.timelineId}`);
  });

  it("builds the trail for a scene", async () => {
    const trail = await breadcrumbsForScene(ids.sceneId);
    expect(trail.map((c) => c.label)).toEqual(["World", "Event", "Scene"]);
    expect(trail[1].href).toBe(`/events/${ids.eventId}`);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- breadcrumbs`
Expected: FAIL — cannot resolve `@/lib/breadcrumbs`.

- [ ] **Step 3: Implement `src/lib/breadcrumbs.ts`**

```ts
import { prisma } from "@/lib/prisma";

export type Crumb = { label: string; href: string };

export async function breadcrumbsForEvent(eventId: string): Promise<Crumb[]> {
  const event = await prisma.event.findUniqueOrThrow({
    where: { id: eventId },
    include: { period: { include: { timeline: true } } },
  });
  return [
    { label: event.period.timeline.name, href: `/timelines/${event.period.timelineId}` },
    { label: event.name, href: `/events/${event.id}` },
  ];
}

export async function breadcrumbsForScene(sceneId: string): Promise<Crumb[]> {
  const scene = await prisma.scene.findUniqueOrThrow({
    where: { id: sceneId },
    include: { event: { include: { period: { include: { timeline: true } } } } },
  });
  return [
    { label: scene.event.period.timeline.name, href: `/timelines/${scene.event.period.timelineId}` },
    { label: scene.event.name, href: `/events/${scene.eventId}` },
    { label: scene.title, href: `/scenes/${scene.id}` },
  ];
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- breadcrumbs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/breadcrumbs.ts tests/breadcrumbs.test.ts
git commit -m "feat: add breadcrumb trail helpers"
```

---

## Task 11: App shell, global styles, and Breadcrumbs component

**Files:**
- Modify: `src/app/layout.tsx`, `src/app/globals.css`
- Create: `src/components/Breadcrumbs.tsx`
- Test: `tests/components/Breadcrumbs.test.tsx`

- [ ] **Step 1: Write the failing component test**

Create `tests/components/Breadcrumbs.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Breadcrumbs } from "@/components/Breadcrumbs";

describe("Breadcrumbs", () => {
  it("renders each crumb as a link with the right href", () => {
    render(
      <Breadcrumbs
        trail={[
          { label: "World", href: "/timelines/1" },
          { label: "Event", href: "/events/2" },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "World" })).toHaveAttribute("href", "/timelines/1");
    expect(screen.getByText("Event")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- Breadcrumbs`
Expected: FAIL — cannot resolve `@/components/Breadcrumbs`.

- [ ] **Step 3: Implement `src/components/Breadcrumbs.tsx`**

```tsx
import Link from "next/link";
import type { Crumb } from "@/lib/breadcrumbs";

export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <Link href="/">🔬</Link>
      {trail.map((crumb, i) => (
        <span key={crumb.href}>
          <span className="sep">›</span>
          {i === trail.length - 1 ? (
            <span aria-current="page">{crumb.label}</span>
          ) : (
            <Link href={crumb.href}>{crumb.label}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test -- Breadcrumbs`
Expected: PASS.

- [ ] **Step 5: Set the neutral palette in `src/app/globals.css`**

Replace the file contents with a neutral light base plus a single accent (full palette deferred per the spec):

```css
:root {
  --bg: #fbfbfa;
  --surface: #ffffff;
  --border: #e6e6e3;
  --text: #1d1d1f;
  --muted: #6b6b70;
  --accent: #5b6cff;
  --accent-soft: #eef0ff;
  --danger: #d1495b;
  --radius: 10px;
  --gap: 16px;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  line-height: 1.5;
}

a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }

.page { max-width: 920px; margin: 0 auto; padding: 24px; }

.breadcrumbs { display: flex; gap: 8px; align-items: center; color: var(--muted); margin-bottom: 16px; font-size: 14px; }
.breadcrumbs .sep { margin: 0 4px; color: var(--border); }

.card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 16px; }

.btn { display: inline-flex; align-items: center; gap: 6px; background: var(--accent); color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; font-size: 14px; cursor: pointer; }
.btn:hover { filter: brightness(1.05); }
.btn-ghost { background: transparent; color: var(--accent); border: 1px dashed var(--border); }
```

- [ ] **Step 6: Update `src/app/layout.tsx`**

```tsx
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Microscope",
  description: "Author a Microscope-style history.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main className="page">{children}</main>
      </body>
    </html>
  );
}
```

- [ ] **Step 7: Run the full test suite**

Run: `npm test`
Expected: PASS (all suites so far green).

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add app shell, neutral palette, and Breadcrumbs"
```

---

## Task 12: Reusable EditDrawer and InlineEditableText

**Files:**
- Create: `src/components/EditDrawer.tsx`, `src/components/InlineEditableText.tsx`
- Test: `tests/components/EditDrawer.test.tsx`, `tests/components/InlineEditableText.test.tsx`
- Modify: `src/app/globals.css` (drawer + inline styles)

- [ ] **Step 1: Write the failing tests**

Create `tests/components/InlineEditableText.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InlineEditableText } from "@/components/InlineEditableText";

describe("InlineEditableText", () => {
  it("shows the value and enters edit mode on click", async () => {
    render(<InlineEditableText value="Hello" onSave={vi.fn()} ariaLabel="Name" />);
    await userEvent.click(screen.getByText("Hello"));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Hello");
  });

  it("calls onSave with the new value on blur", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<InlineEditableText value="Hello" onSave={onSave} ariaLabel="Name" />);
    await userEvent.click(screen.getByText("Hello"));
    const input = screen.getByRole("textbox", { name: "Name" });
    await userEvent.clear(input);
    await userEvent.type(input, "World");
    await userEvent.tab();
    expect(onSave).toHaveBeenCalledWith("World");
  });

  it("does not call onSave when the value is unchanged", async () => {
    const onSave = vi.fn();
    render(<InlineEditableText value="Hello" onSave={onSave} ariaLabel="Name" />);
    await userEvent.click(screen.getByText("Hello"));
    await userEvent.tab();
    expect(onSave).not.toHaveBeenCalled();
  });
});
```

Create `tests/components/EditDrawer.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditDrawer } from "@/components/EditDrawer";

describe("EditDrawer", () => {
  it("renders fields and submits trimmed values", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <EditDrawer
        open
        title="Add Period"
        fields={[
          { name: "name", label: "Name", value: "" },
          { name: "description", label: "Description", value: "", multiline: true },
        ]}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />,
    );
    await userEvent.type(screen.getByLabelText("Name"), "The Long War");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith({ name: "The Long War", description: "" });
  });

  it("calls onClose when Cancel is clicked", async () => {
    const onClose = vi.fn();
    render(
      <EditDrawer open title="Add" fields={[{ name: "name", label: "Name", value: "" }]} onSubmit={vi.fn()} onClose={onClose} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing when closed", () => {
    const { container } = render(
      <EditDrawer open={false} title="Add" fields={[]} onSubmit={vi.fn()} onClose={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- EditDrawer InlineEditableText`
Expected: FAIL — components cannot be resolved.

- [ ] **Step 3: Implement `src/components/InlineEditableText.tsx`**

```tsx
"use client";

import { useState } from "react";

export function InlineEditableText({
  value,
  onSave,
  ariaLabel,
  as = "span",
  placeholder = "—",
}: {
  value: string;
  onSave: (next: string) => void | Promise<void>;
  ariaLabel: string;
  as?: "span" | "h1" | "h2";
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const Tag = as;

  async function commit() {
    setEditing(false);
    const next = draft.trim();
    if (next !== value) await onSave(next);
  }

  if (editing) {
    return (
      <input
        className="inline-input"
        aria-label={ariaLabel}
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
      />
    );
  }

  return (
    <Tag
      className="inline-text"
      tabIndex={0}
      role="button"
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          setDraft(value);
          setEditing(true);
        }
      }}
    >
      {value || <span className="muted">{placeholder}</span>}
    </Tag>
  );
}
```

- [ ] **Step 4: Implement `src/components/EditDrawer.tsx`**

```tsx
"use client";

import { useState, useTransition } from "react";

export type DrawerField = {
  name: string;
  label: string;
  value: string;
  multiline?: boolean;
  placeholder?: string;
};

export function EditDrawer({
  open,
  title,
  fields,
  onSubmit,
  onClose,
  submitLabel = "Save",
}: {
  open: boolean;
  title: string;
  fields: DrawerField[];
  onSubmit: (values: Record<string, string>) => void | Promise<void>;
  onClose: () => void;
  submitLabel?: string;
}) {
  const initial = Object.fromEntries(fields.map((f) => [f.name, f.value]));
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [pending, startTransition] = useTransition();

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await onSubmit(values);
    });
  }

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <form className="drawer" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2 className="drawer-title">{title}</h2>
        {fields.map((f) => (
          <label key={f.name} className="drawer-field">
            <span className="label">{f.label}</span>
            {f.multiline ? (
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
          </label>
        ))}
        <div className="drawer-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={pending}>
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
```

- [ ] **Step 5: Append drawer/inline styles to `src/app/globals.css`**

```css
.inline-text { cursor: text; border-radius: 6px; padding: 2px 4px; }
.inline-text:hover { background: var(--accent-soft); }
.inline-input { font: inherit; border: 1px solid var(--accent); border-radius: 6px; padding: 2px 4px; }
.muted { color: var(--muted); }

.drawer-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.18); display: flex; justify-content: flex-end; z-index: 50; }
.drawer { width: min(440px, 100%); height: 100%; background: var(--surface); border-left: 1px solid var(--border); padding: 24px; display: flex; flex-direction: column; gap: 14px; overflow-y: auto; }
.drawer-title { margin: 0 0 8px; font-size: 18px; }
.drawer-field { display: flex; flex-direction: column; gap: 4px; }
.drawer-field .label { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
.drawer-field input, .drawer-field textarea { font: inherit; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); }
.drawer-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: auto; }
```

- [ ] **Step 6: Run to verify pass**

Run: `npm test -- EditDrawer InlineEditableText`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: add EditDrawer and InlineEditableText components"
```

---

## Task 13: Landing page (timeline list + create/edit)

**Files:**
- Create: `src/components/TimelineList.tsx`
- Modify: `src/app/page.tsx`
- Test: `tests/components/TimelineList.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `tests/components/TimelineList.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TimelineList } from "@/components/TimelineList";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("TimelineList", () => {
  const timelines = [
    { id: "1", name: "Aether", description: "A floating world" },
    { id: "2", name: "Deeps", description: null },
  ];

  it("lists timelines as links to their pages", () => {
    render(<TimelineList timelines={timelines} onCreate={vi.fn()} />);
    expect(screen.getByRole("link", { name: /Aether/ })).toHaveAttribute("href", "/timelines/1");
    expect(screen.getByText("A floating world")).toBeInTheDocument();
  });

  it("opens the create drawer and submits a new timeline", async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(<TimelineList timelines={timelines} onCreate={onCreate} />);
    await userEvent.click(screen.getByRole("button", { name: /New Timeline/ }));
    await userEvent.type(screen.getByLabelText("Name"), "Third World");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onCreate).toHaveBeenCalledWith({ name: "Third World", description: "" });
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- TimelineList`
Expected: FAIL — cannot resolve `@/components/TimelineList`.

- [ ] **Step 3: Implement `src/components/TimelineList.tsx`**

```tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditDrawer } from "./EditDrawer";

type TimelineSummary = { id: string; name: string; description: string | null };

export function TimelineList({
  timelines,
  onCreate,
}: {
  timelines: TimelineSummary[];
  onCreate: (input: { name: string; description: string }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <div>
      <header className="list-header">
        <h1>Timelines</h1>
        <button className="btn" onClick={() => setOpen(true)}>
          + New Timeline
        </button>
      </header>

      {timelines.length === 0 ? (
        <p className="muted">No timelines yet. Create your first history.</p>
      ) : (
        <ul className="card-grid">
          {timelines.map((t) => (
            <li key={t.id} className="card">
              <Link href={`/timelines/${t.id}`}>
                <h3>{t.name}</h3>
              </Link>
              {t.description && <p className="muted">{t.description}</p>}
            </li>
          ))}
        </ul>
      )}

      <EditDrawer
        open={open}
        title="New Timeline"
        fields={[
          { name: "name", label: "Name", value: "" },
          { name: "description", label: "Description", value: "", multiline: true },
        ]}
        onSubmit={async (v) => {
          await onCreate({ name: v.name, description: v.description });
          setOpen(false);
          router.refresh();
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
```

- [ ] **Step 4: Wire the landing page `src/app/page.tsx`**

```tsx
import { prisma } from "@/lib/prisma";
import { TimelineList } from "@/components/TimelineList";
import { createTimeline } from "@/app/actions/timelines";

export default async function HomePage() {
  const timelines = await prisma.timeline.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, description: true },
  });

  async function onCreate(input: { name: string; description: string }) {
    "use server";
    await createTimeline(input);
  }

  return <TimelineList timelines={timelines} onCreate={onCreate} />;
}
```

- [ ] **Step 5: Append list styles to `src/app/globals.css`**

```css
.list-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
.card-grid { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: var(--gap); }
.card h3 { margin: 0 0 6px; }
```

- [ ] **Step 6: Run to verify pass**

Run: `npm test -- TimelineList`
Expected: PASS.

- [ ] **Step 7: Manual smoke check**

Run: `npm run dev`, open `http://localhost:3000`, create a timeline, confirm it appears and links to `/timelines/<id>` (the page will 404 until Task 14 — that's expected). Stop the server.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add landing page with timeline list and create drawer"
```

---

## Task 14: Timeline view — Periods with inline Event expansion

**Files:**
- Create: `src/components/PeriodCard.tsx`, `src/components/EventCard.tsx`, `src/app/timelines/[id]/page.tsx`
- Test: `tests/components/PeriodCard.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `tests/components/PeriodCard.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PeriodCard } from "@/components/PeriodCard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const period = {
  id: "p1",
  name: "The Long War",
  description: "A generation of siege.",
  date: "Year 400",
  events: [
    { id: "e1", name: "First Siege", description: null, date: null },
    { id: "e2", name: "The Betrayal", description: null, date: null },
  ],
};

const actions = {
  onUpdate: vi.fn().mockResolvedValue(undefined),
  onAddEvent: vi.fn().mockResolvedValue(undefined),
};

describe("PeriodCard", () => {
  it("shows the period name and hides events until expanded", () => {
    render(<PeriodCard period={period} {...actions} />);
    expect(screen.getByText("The Long War")).toBeInTheDocument();
    expect(screen.queryByText("First Siege")).not.toBeInTheDocument();
  });

  it("reveals events inline when expanded", async () => {
    render(<PeriodCard period={period} {...actions} />);
    await userEvent.click(screen.getByRole("button", { name: /expand/i }));
    expect(screen.getByRole("link", { name: /First Siege/ })).toHaveAttribute("href", "/events/e1");
    expect(screen.getByText("The Betrayal")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- PeriodCard`
Expected: FAIL — cannot resolve `@/components/PeriodCard`.

- [ ] **Step 3: Implement `src/components/EventCard.tsx`**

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
    <li className="event-card">
      <Link href={`/events/${event.id}`}>
        <strong>{event.name}</strong>
      </Link>
      {event.date && <span className="event-date">{event.date}</span>}
      {event.description && <p className="muted">{event.description}</p>}
    </li>
  );
}
```

- [ ] **Step 4: Implement `src/components/PeriodCard.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EventCard, type EventSummary } from "./EventCard";
import { InlineEditableText } from "./InlineEditableText";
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
  onUpdate: (id: string, input: { name?: string; description?: string }) => Promise<void>;
  onAddEvent: (periodId: string, input: { name: string; description: string }) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [adding, setAdding] = useState(false);
  const router = useRouter();

  return (
    <li className="card period-card">
      <div className="period-head">
        <button
          className="expander"
          aria-label={expanded ? "Collapse period" : "Expand period"}
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "▾" : "▸"}
        </button>
        <div className="period-title">
          <InlineEditableText
            as="h2"
            ariaLabel="Period name"
            value={period.name}
            onSave={async (name) => {
              await onUpdate(period.id, { name });
              router.refresh();
            }}
          />
          {period.date && <span className="muted period-date">{period.date}</span>}
        </div>
      </div>

      <InlineEditableText
        ariaLabel="Period description"
        value={period.description ?? ""}
        placeholder="Add a description…"
        onSave={async (description) => {
          await onUpdate(period.id, { description });
          router.refresh();
        }}
      />

      {expanded && (
        <div className="period-events">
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

      <EditDrawer
        open={adding}
        title="New Event"
        fields={[
          { name: "name", label: "Name", value: "" },
          { name: "description", label: "Description", value: "", multiline: true },
        ]}
        onSubmit={async (v) => {
          await onAddEvent(period.id, { name: v.name, description: v.description });
          setAdding(false);
          router.refresh();
        }}
        onClose={() => setAdding(false)}
      />
    </li>
  );
}
```

- [ ] **Step 5: Implement the timeline page `src/app/timelines/[id]/page.tsx`**

```tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PeriodCard } from "@/components/PeriodCard";
import { createPeriod, updatePeriod } from "@/app/actions/periods";
import { createEvent } from "@/app/actions/events";
import { TimelineHeader } from "@/components/TimelineHeader";
import { AddPeriodButton } from "@/components/AddPeriodButton";

export default async function TimelinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const timeline = await prisma.timeline.findUnique({
    where: { id },
    include: {
      periods: {
        orderBy: { position: "asc" },
        include: { events: { orderBy: { position: "asc" } } },
      },
    },
  });
  if (!timeline) notFound();

  async function onAddPeriod(input: { name: string; description: string }) {
    "use server";
    await createPeriod({ timelineId: id, name: input.name, description: input.description });
  }
  async function onUpdatePeriod(periodId: string, input: { name?: string; description?: string }) {
    "use server";
    await updatePeriod(periodId, input);
  }
  async function onAddEvent(periodId: string, input: { name: string; description: string }) {
    "use server";
    await createEvent({ periodId, name: input.name, description: input.description });
  }

  return (
    <div>
      <Breadcrumbs trail={[{ label: timeline.name, href: `/timelines/${id}` }]} />
      <TimelineHeader timelineId={id} name={timeline.name} description={timeline.description} />
      <ul className="period-list">
        {timeline.periods.map((p) => (
          <PeriodCard
            key={p.id}
            period={{
              id: p.id,
              name: p.name,
              description: p.description,
              date: p.date,
              events: p.events.map((e) => ({
                id: e.id,
                name: e.name,
                description: e.description,
                date: e.date,
              })),
            }}
            onUpdate={onUpdatePeriod}
            onAddEvent={onAddEvent}
          />
        ))}
      </ul>
      <AddPeriodButton onAddPeriod={onAddPeriod} />
    </div>
  );
}
```

- [ ] **Step 6: Implement `src/components/TimelineHeader.tsx`**

```tsx
"use client";

import { useRouter } from "next/navigation";
import { InlineEditableText } from "./InlineEditableText";
import { updateTimeline } from "@/app/actions/timelines";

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
  return (
    <header className="timeline-header">
      <InlineEditableText
        as="h1"
        ariaLabel="Timeline name"
        value={name}
        onSave={async (next) => {
          await updateTimeline(timelineId, { name: next });
          router.refresh();
        }}
      />
      <InlineEditableText
        ariaLabel="Timeline description"
        value={description ?? ""}
        placeholder="Add a description…"
        onSave={async (next) => {
          await updateTimeline(timelineId, { description: next });
          router.refresh();
        }}
      />
    </header>
  );
}
```

- [ ] **Step 7: Implement `src/components/AddPeriodButton.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EditDrawer } from "./EditDrawer";

export function AddPeriodButton({
  onAddPeriod,
}: {
  onAddPeriod: (input: { name: string; description: string }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>
        + Add Period
      </button>
      <EditDrawer
        open={open}
        title="New Period"
        fields={[
          { name: "name", label: "Name", value: "" },
          { name: "description", label: "Description", value: "", multiline: true },
        ]}
        onSubmit={async (v) => {
          await onAddPeriod({ name: v.name, description: v.description });
          setOpen(false);
          router.refresh();
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
```

- [ ] **Step 8: Append timeline styles to `src/app/globals.css`**

```css
.timeline-header { margin-bottom: 20px; }
.period-list { list-style: none; padding: 0; margin: 0 0 16px; display: flex; flex-direction: column; gap: 12px; }
.period-card { display: flex; flex-direction: column; gap: 8px; }
.period-head { display: flex; align-items: flex-start; gap: 8px; }
.expander { background: none; border: 0; font-size: 16px; cursor: pointer; color: var(--muted); }
.period-title { display: flex; align-items: baseline; gap: 10px; }
.period-title h2 { margin: 0; font-size: 18px; }
.period-events { border-top: 1px solid var(--border); padding-top: 10px; margin-top: 4px; }
.event-list { list-style: none; padding: 0; margin: 0 0 8px; display: flex; flex-direction: column; gap: 6px; }
.event-card { padding: 8px 10px; background: var(--bg); border: 1px solid var(--border); border-radius: 8px; }
.event-date { margin-left: 8px; font-size: 12px; color: var(--muted); }
```

- [ ] **Step 9: Run component test + manual check**

Run: `npm test -- PeriodCard`
Expected: PASS.

Then `npm run dev`: create a timeline, open it, add a period, expand it, add an event, edit names inline. Confirm data persists on refresh. Stop the server.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: add timeline view with periods and inline events"
```

---

## Task 15: Drag-to-reorder & insert-between (dnd-kit)

**Files:**
- Create: `src/components/SortableList.tsx` (includes the `SortableRow` drag handle), `src/components/PeriodListClient.tsx`
- Test: `tests/components/SortableList.test.tsx`
- Modify: `src/app/timelines/[id]/page.tsx` (add the move action, render via `PeriodListClient`)

- [ ] **Step 1: Install dnd-kit**

```bash
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

- [ ] **Step 2: Write the failing test for neighbor computation**

The pure "what are the neighbors after a drop" calc is the testable core. Create `tests/components/SortableList.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { neighborsAfterMove } from "@/components/SortableList";

describe("neighborsAfterMove", () => {
  const ids = ["a", "b", "c", "d"];

  it("moving c between a and b yields before=a, after=b", () => {
    // c (index 2) dropped at index 1
    expect(neighborsAfterMove(ids, "c", 1)).toEqual({ beforeId: "a", afterId: "b" });
  });

  it("moving to the top yields before=null", () => {
    expect(neighborsAfterMove(ids, "c", 0)).toEqual({ beforeId: null, afterId: "a" });
  });

  it("moving to the bottom yields after=null", () => {
    expect(neighborsAfterMove(ids, "a", 3)).toEqual({ beforeId: "d", afterId: null });
  });
});
```

- [ ] **Step 3: Run to verify failure**

Run: `npm test -- SortableList`
Expected: FAIL — cannot resolve `@/components/SortableList`.

- [ ] **Step 4: Implement `src/components/SortableList.tsx`**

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
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button className="drag-handle" aria-label="Drag to reorder" {...attributes} {...listeners}>
        ⠿
      </button>
      {children}
    </div>
  );
}

export function SortableList({
  ids,
  onMove,
  children,
}: {
  ids: string[];
  onMove: (movedId: string, neighbors: { beforeId: string | null; afterId: string | null }) => void | Promise<void>;
  children: React.ReactNode;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const targetIndex = ids.indexOf(over.id as string);
    onMove(active.id as string, neighborsAfterMove(ids, active.id as string, targetIndex));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}
```

- [ ] **Step 5: Run to verify pass**

Run: `npm test -- SortableList`
Expected: PASS.

- [ ] **Step 6: Wrap the period list with SortableList**

In `src/app/timelines/[id]/page.tsx`, add a move server action and a client wrapper. First add the action inside `TimelinePage`:

```tsx
import { movePeriod } from "@/app/actions/periods";
// ...inside the component, alongside the other actions:
  async function onMovePeriod(
    periodId: string,
    neighbors: { beforeId: string | null; afterId: string | null },
  ) {
    "use server";
    await movePeriod(periodId, neighbors);
  }
```

Create `src/components/PeriodListClient.tsx` to host the DnD context:

```tsx
"use client";

import { useRouter } from "next/navigation";
import { SortableList, SortableRow } from "./SortableList";
import { PeriodCard, type PeriodWithEvents } from "./PeriodCard";

export function PeriodListClient({
  periods,
  onUpdate,
  onAddEvent,
  onMove,
}: {
  periods: PeriodWithEvents[];
  onUpdate: (id: string, input: { name?: string; description?: string }) => Promise<void>;
  onAddEvent: (periodId: string, input: { name: string; description: string }) => Promise<void>;
  onMove: (id: string, neighbors: { beforeId: string | null; afterId: string | null }) => Promise<void>;
}) {
  const router = useRouter();
  const ids = periods.map((p) => p.id);

  return (
    <ul className="period-list">
      <SortableList
        ids={ids}
        onMove={async (id, neighbors) => {
          await onMove(id, neighbors);
          router.refresh();
        }}
      >
        {periods.map((p) => (
          <SortableRow key={p.id} id={p.id}>
            <PeriodCard period={p} onUpdate={onUpdate} onAddEvent={onAddEvent} />
          </SortableRow>
        ))}
      </SortableList>
    </ul>
  );
}
```

Then in `page.tsx`, replace the inline `<ul className="period-list">…</ul>` with:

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
/>
```

Add `import { PeriodListClient } from "@/components/PeriodListClient";` at the top.

- [ ] **Step 7: Add drag-handle style to `src/app/globals.css`**

```css
.drag-handle { background: none; border: 0; cursor: grab; color: var(--muted); font-size: 14px; padding: 0 6px; }
.drag-handle:active { cursor: grabbing; }
```

- [ ] **Step 8: Run full suite + manual check**

Run: `npm test`
Expected: PASS.

Then `npm run dev`: drag a period to reorder it; refresh and confirm the new order persists. Stop the server.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: add drag-to-reorder for periods with midpoint positioning"
```

---

## Task 16: Event view (Scene cards + add Scene)

**Files:**
- Create: `src/components/SceneCard.tsx`, `src/app/events/[id]/page.tsx`, `src/components/EventHeader.tsx`, `src/components/AddSceneButton.tsx`
- Test: `tests/components/SceneCard.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `tests/components/SceneCard.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SceneCard } from "@/components/SceneCard";

describe("SceneCard", () => {
  it("links to the scene page with its title", () => {
    render(<SceneCard scene={{ id: "s1", title: "The last council" }} />);
    expect(screen.getByRole("link", { name: /The last council/ })).toHaveAttribute("href", "/scenes/s1");
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- SceneCard`
Expected: FAIL — cannot resolve `@/components/SceneCard`.

- [ ] **Step 3: Implement `src/components/SceneCard.tsx`**

```tsx
import Link from "next/link";

export function SceneCard({ scene }: { scene: { id: string; title: string } }) {
  return (
    <li className="card scene-card">
      <Link href={`/scenes/${scene.id}`}>
        <h3>🎭 {scene.title}</h3>
      </Link>
    </li>
  );
}
```

- [ ] **Step 4: Implement `src/components/EventHeader.tsx`**

```tsx
"use client";

import { useRouter } from "next/navigation";
import { InlineEditableText } from "./InlineEditableText";
import { updateEvent } from "@/app/actions/events";

export function EventHeader({
  eventId,
  name,
  description,
}: {
  eventId: string;
  name: string;
  description: string | null;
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
    </header>
  );
}
```

- [ ] **Step 5: Implement `src/components/AddSceneButton.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EditDrawer } from "./EditDrawer";

export function AddSceneButton({
  onAddScene,
}: {
  onAddScene: (input: { title: string }) => Promise<void>;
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
        fields={[{ name: "title", label: "Title", value: "" }]}
        onSubmit={async (v) => {
          await onAddScene({ title: v.title });
          setOpen(false);
          router.refresh();
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
```

- [ ] **Step 6: Implement the event page `src/app/events/[id]/page.tsx`**

```tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { breadcrumbsForEvent } from "@/lib/breadcrumbs";
import { EventHeader } from "@/components/EventHeader";
import { SceneCard } from "@/components/SceneCard";
import { AddSceneButton } from "@/components/AddSceneButton";
import { createScene } from "@/app/actions/scenes";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await prisma.event.findUnique({
    where: { id },
    include: { scenes: { orderBy: { position: "asc" }, select: { id: true, title: true } } },
  });
  if (!event) notFound();

  const trail = await breadcrumbsForEvent(id);

  async function onAddScene(input: { title: string }) {
    "use server";
    await createScene({ eventId: id, title: input.title });
  }

  return (
    <div>
      <Breadcrumbs trail={trail} />
      <EventHeader eventId={id} name={event.name} description={event.description} />
      {event.scenes.length === 0 ? (
        <p className="muted">No scenes yet.</p>
      ) : (
        <ul className="card-grid">
          {event.scenes.map((s) => (
            <SceneCard key={s.id} scene={s} />
          ))}
        </ul>
      )}
      <div style={{ marginTop: 16 }}>
        <AddSceneButton onAddScene={onAddScene} />
      </div>
    </div>
  );
}
```

- [ ] **Step 7: Run test + manual check**

Run: `npm test -- SceneCard`
Expected: PASS.

Then `npm run dev`: from a timeline, open an event (click an event link), add a scene, confirm it links to `/scenes/<id>` (the scene page lands in Task 17). Stop the server.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add event view with scene cards and add-scene drawer"
```

---

## Task 17: Scene view + Markdown editor

**Files:**
- Create: `src/components/MarkdownEditor.tsx`, `src/components/SceneView.tsx`, `src/app/scenes/[id]/page.tsx`
- Test: `tests/components/MarkdownEditor.test.tsx`

- [ ] **Step 1: Install markdown deps**

```bash
npm install react-markdown remark-gfm
```

- [ ] **Step 2: Write the failing test**

Create `tests/components/MarkdownEditor.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MarkdownEditor } from "@/components/MarkdownEditor";

describe("MarkdownEditor", () => {
  it("edits the body and saves it", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<MarkdownEditor initialBody="ALICE: Hello." onSave={onSave} />);
    const box = screen.getByRole("textbox", { name: "Scene body" });
    await userEvent.clear(box);
    await userEvent.type(box, "BOB: Goodbye.");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith("BOB: Goodbye.");
  });

  it("toggles a rendered preview", async () => {
    render(<MarkdownEditor initialBody="# Title" onSave={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Preview" }));
    expect(screen.getByRole("heading", { name: "Title" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run to verify failure**

Run: `npm test -- MarkdownEditor`
Expected: FAIL — cannot resolve `@/components/MarkdownEditor`.

- [ ] **Step 4: Implement `src/components/MarkdownEditor.tsx`**

```tsx
"use client";

import { useState, useTransition } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function MarkdownEditor({
  initialBody,
  onSave,
}: {
  initialBody: string;
  onSave: (body: string) => void | Promise<void>;
}) {
  const [body, setBody] = useState(initialBody);
  const [preview, setPreview] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="md-editor">
      <div className="md-tabs">
        <button className={preview ? "" : "active"} onClick={() => setPreview(false)}>
          Write
        </button>
        <button className={preview ? "active" : ""} onClick={() => setPreview(true)}>
          Preview
        </button>
      </div>

      {preview ? (
        <div className="md-rendered scene-body">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
        </div>
      ) : (
        <textarea
          aria-label="Scene body"
          className="md-textarea"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={18}
        />
      )}

      <div className="md-actions">
        <button
          className="btn"
          disabled={pending}
          onClick={() => startTransition(async () => onSave(body))}
        >
          Save
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Implement `src/components/SceneView.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { InlineEditableText } from "./InlineEditableText";
import { MarkdownEditor } from "./MarkdownEditor";

export function SceneView({
  scene,
  onSaveTitle,
  onSaveBody,
}: {
  scene: { id: string; title: string; body: string };
  onSaveTitle: (title: string) => Promise<void>;
  onSaveBody: (body: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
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
        <button className="btn-ghost" onClick={() => setEditing((v) => !v)}>
          {editing ? "Done" : "Edit script"}
        </button>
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
            <p className="muted">This scene is empty. Click “Edit script” to write it.</p>
          )}
        </div>
      )}
    </article>
  );
}
```

- [ ] **Step 6: Implement the scene page `src/app/scenes/[id]/page.tsx`**

```tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { breadcrumbsForScene } from "@/lib/breadcrumbs";
import { SceneView } from "@/components/SceneView";
import { updateScene } from "@/app/actions/scenes";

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

  return (
    <div>
      <Breadcrumbs trail={trail} />
      <SceneView
        scene={{ id: scene.id, title: scene.title, body: scene.body }}
        onSaveTitle={onSaveTitle}
        onSaveBody={onSaveBody}
      />
    </div>
  );
}
```

- [ ] **Step 7: Append scene styles to `src/app/globals.css`**

```css
.scene-titlebar { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.scene-body { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 24px; line-height: 1.7; }
.scene-body h1, .scene-body h2, .scene-body h3 { margin-top: 1.2em; }
.md-tabs { display: flex; gap: 6px; margin-bottom: 8px; }
.md-tabs button { background: none; border: 1px solid var(--border); border-radius: 6px; padding: 4px 12px; cursor: pointer; }
.md-tabs button.active { background: var(--accent-soft); border-color: var(--accent); color: var(--accent); }
.md-textarea { width: 100%; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius); }
.md-actions { display: flex; justify-content: flex-end; margin-top: 10px; }
```

- [ ] **Step 8: Run test + manual check**

Run: `npm test -- MarkdownEditor`
Expected: PASS.

Then `npm run dev`: open a scene, click "Edit script", write Markdown like `**ALICE:** We are undone.`, save, confirm it renders. Stop the server.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: add scene view with markdown editor and preview"
```

---

## Task 18: Dockerize (single container + compose)

**Files:**
- Create: `Dockerfile`, `docker-compose.yml`, `.dockerignore`
- Modify: `next.config.ts` (standalone output)

- [ ] **Step 1: Enable standalone output in `next.config.ts`**

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
};

export default nextConfig;
```

- [ ] **Step 2: Write `.dockerignore`**

```
node_modules
.next
.git
.superpowers
tests
e2e
*.db
*.db-journal
```

- [ ] **Step 3: Write the `Dockerfile`**

```dockerfile
# ---- deps ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

# ---- run ----
FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
ENV DATABASE_URL=file:/data/prod.db
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
```

- [ ] **Step 4: Write `docker-entrypoint.sh`**

Applies migrations against the volume-backed DB before starting the server:

```bash
#!/bin/sh
set -e
npx prisma migrate deploy
exec node server.js
```

- [ ] **Step 5: Write `docker-compose.yml`**

```yaml
services:
  microscope:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: "file:/data/prod.db"
    volumes:
      - microscope-data:/data

volumes:
  microscope-data:
```

- [ ] **Step 6: Build and run**

Run: `docker compose up --build`
Expected: image builds, migrations apply, server logs "Ready" on port 3000. Open `http://localhost:3000`, create a timeline.

- [ ] **Step 7: Verify persistence across restarts**

Run: `docker compose down` then `docker compose up`. Confirm the timeline you created is still there (proves the volume persists the SQLite file). Stop with Ctrl-C / `docker compose down`.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: dockerize app with persistent SQLite volume"
```

---

## Task 19: Playwright end-to-end smoke test

**Files:**
- Create: `playwright.config.ts`, `e2e/global-setup.ts`, `e2e/smoke.spec.ts`
- Modify: `package.json` (e2e scripts)

- [ ] **Step 1: Install Playwright**

```bash
npm install -D @playwright/test
npx playwright install chromium
```

- [ ] **Step 2: Add the e2e scripts**

In `package.json` `"scripts"`, add (a dedicated e2e database keeps the test off your dev data; `cross-env` and the npm-script PATH make `next`/`prisma` resolve on Windows without `sh`):

```json
"e2e:serve": "cross-env DATABASE_URL=file:./e2e.db next dev -p 3100",
"test:e2e": "playwright test"
```

- [ ] **Step 3: Write `e2e/global-setup.ts`**

Runs migrations against the e2e database once, before the server starts — using `npx` so it works in any OS shell:

```ts
import { execSync } from "node:child_process";

export default function globalSetup() {
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: "file:./e2e.db" },
  });
}
```

- [ ] **Step 4: Write `playwright.config.ts`**

```ts
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "npm run e2e:serve",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 120000,
  },
});
```

- [ ] **Step 5: Write `e2e/smoke.spec.ts`**

```ts
import { test, expect } from "@playwright/test";

test("create timeline -> period -> event -> scene and read it", async ({ page }) => {
  await page.goto("/");

  // Create a timeline
  await page.getByRole("button", { name: "+ New Timeline" }).click();
  await page.getByLabel("Name").fill("E2E World");
  await page.getByRole("button", { name: "Save" }).click();

  // Open it
  await page.getByRole("link", { name: "E2E World" }).click();
  await expect(page.getByRole("heading", { name: "E2E World" })).toBeVisible();

  // Add a period
  await page.getByRole("button", { name: "+ Add Period" }).click();
  await page.getByLabel("Name").fill("The Long War");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The Long War")).toBeVisible();

  // Expand and add an event
  await page.getByRole("button", { name: /expand/i }).click();
  await page.getByRole("button", { name: "+ Add Event" }).click();
  await page.getByLabel("Name").fill("The Betrayal");
  await page.getByRole("button", { name: "Save" }).click();

  // Open the event, add a scene
  await page.getByRole("link", { name: /The Betrayal/ }).click();
  await page.getByRole("button", { name: "+ Add Scene" }).click();
  await page.getByLabel("Title").fill("The last council");
  await page.getByRole("button", { name: "Save" }).click();

  // Open the scene, write a body
  await page.getByRole("link", { name: /The last council/ }).click();
  await page.getByRole("button", { name: "Edit script" }).click();
  await page.getByRole("textbox", { name: "Scene body" }).fill("**ALICE:** We are undone.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("We are undone.")).toBeVisible();
});
```

- [ ] **Step 6: Run the e2e test**

Run: `npm run test:e2e`
Expected: PASS, 1 test. (Delete `e2e.db` afterward if you want a clean slate; it's gitignored.)

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "test: add Playwright end-to-end smoke test"
```

---

## Final verification

- [ ] **Run the full unit/component suite:** `npm test` → all green.
- [ ] **Run e2e:** `npm run test:e2e` → green.
- [ ] **Build:** `npm run build` → succeeds with no type errors.
- [ ] **Docker:** `docker compose up --build` → app reachable at `http://localhost:3000`, data persists across `down`/`up`.

---

## Spec coverage check

- **Landing page (list timelines)** → Task 13.
- **Timeline view (name, description, periods, inline events)** → Task 14.
- **Period/Event as cards with name/description/date** → Tasks 14, 16.
- **Scene view (own page, reads like a play, link back to event)** → Task 17 (+ breadcrumbs Task 10).
- **Editing (inline for name/description, drawer for adding + scene body)** → Tasks 12–17.
- **Ordering / insert-between** → Tasks 4, 7, 8, 9, 15.
- **Tone reserved, not shown** → Task 2 schema; `tone` accepted by update actions, never rendered.
- **Scene extensible metadata (export-ready frontmatter)** → Tasks 2, 9.
- **Stack: Next.js + SQLite + Prisma, single Docker container** → Tasks 1, 2, 18.
- **Clean minimal UI + one accent (palette deferred)** → Task 11.
- **Testing strategy (unit, component, integration, e2e)** → Tasks 3–17, 19.

## Notes for future passes (not in scope now)

- **Export to Markdown/text:** Scene `body` + `metadata` (as frontmatter) + the hierarchy map directly to files; add an export action and route later.
- **Tone in the UI:** the nullable `tone` field is already accepted by update actions; surface it with color cues when desired.
- **Full palette exploration:** do this against the real rendered UI (per the spec's deferral).
- **Insert-between affordance:** drag-reorder already produces midpoint positions; an explicit "insert here" button between cards can reuse `movePeriod`/`createPeriod`.
- **Position renormalize:** `needsRenormalize`/`renormalizePositions` exist (Task 4); wire a maintenance pass if positions ever get too dense.
