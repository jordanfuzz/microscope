# Microscope — Design Spec

**Date:** 2026-06-12
**Status:** Approved (design phase)

## Overview

Microscope is a local, single-user web application for authoring a
Microscope-style history. It removes the game mechanics of the *Microscope* RPG
by Ben Robbins and keeps its storytelling structure: a nested
**Timeline → Period → Event → Scene** hierarchy that the user navigates by
"zooming" in and out, and edits with minimal friction.

The first pass deliberately **excludes** authentication, the Light/Dark *Tone*
mechanic in the UI, and export. The data model is designed so that Tone and a
clean text/Markdown export can be added later without a schema migration.

## Goals

- Browse a history at every level of zoom: Timeline, Period, Event, Scene.
- Add and edit objects quickly and intuitively.
- Fast page loads.
- Run locally in Docker on Windows.
- Be structured so a future Markdown/text export is a near-trivial addition.

## Non-goals (first pass)

- No authentication or multi-user / per-user data (single user assumed).
- No Tone (Light/Dark) surfaced in the UI (field reserved in schema only).
- No export feature yet (schema kept export-ready).

## Architecture

- **One Next.js application** (App Router), React + TypeScript, serving both the
  UI and the backend via **Route Handlers / Server Actions**. No separate
  Express service — a standalone API earns its keep only with multiple clients
  or independent scaling, neither of which applies to a single-user local app.
- **SQLite** accessed through the **Prisma** ORM. The database is a single file
  living on a Docker volume. Prisma keeps a future SQLite → Postgres swap to
  mostly a connection-string change.
- **Single Docker container** plus a `docker-compose.yml` that defines the
  named volume for the SQLite file. Targets Docker on Windows.
- **Rendering / data flow:** Server Components fetch data with Prisma for fast
  first loads. Mutations run through Server Actions that validate input and
  revalidate the affected view.

### Why this stack

The user's original sketch (Next.js + separate Express API + Postgres) was
simplified in two places for a single-user local tool: the Express layer was
folded into Next.js, and Postgres was replaced with SQLite to remove a second
container and its configuration. React/Next.js is retained (not overkill here)
because the app has genuine interactivity — drag-to-reorder, insert-between,
and inline Markdown editing.

## Data model (Prisma)

| Entity | Fields |
| --- | --- |
| **Timeline** | `id`, `name`, `description?`, `createdAt`, `updatedAt` → has many Periods |
| **Period** | `id`, `timelineId`, `name`, `description?`, `date?` (string), `position` (float), `tone?` (nullable enum, not shown in UI), `createdAt`, `updatedAt` → has many Events |
| **Event** | `id`, `periodId`, `name`, `description?`, `date?` (string), `position` (float), `tone?`, `createdAt`, `updatedAt` → has many Scenes |
| **Scene** | `id`, `eventId`, `title`, `body` (Markdown text), `position` (float), `metadata` (JSON, default `{}`), `tone?`, `createdAt`, `updatedAt` |

Notes:

- `date` is a freeform **string**, not a date object (histories use fictional
  or imprecise dating like "Third Age, year 400").
- `tone?` is a nullable enum (`LIGHT` / `DARK`) present on Period, Event, and
  Scene. It is reserved in the schema but **not surfaced in the UI** in the
  first pass, so enabling it later is a non-breaking, additive change.
- Scene `metadata` is a flexible JSON object so additional structured,
  optional fields can be added per Scene later **without a schema migration**.
  It maps naturally to Markdown frontmatter on export.

### Ordering (the "insert between" mechanic)

Order is explicit and user-controlled — central to Microscope, where authors
constantly wedge new Periods/Events/Scenes between existing ones.

- `position` is a **float**, scoped within the parent.
- **Insert between** two items sets the new item's position to the **midpoint**
  of its neighbors' positions — no mass re-indexing.
- **Drag-to-reorder** updates a single item's position to a new midpoint.
- A periodic **renormalize** pass re-spaces positions to integers when they get
  too close together (float precision guard).

### Export-readiness (future, not built now)

- Scene `body` is already Markdown.
- Scene `metadata` JSON maps directly to Markdown **frontmatter**.
- The Timeline → Period → Event → Scene hierarchy maps to nested headings or a
  file tree.

No schema change is required to add export later.

## Navigation & routes

Navigation is a **hybrid**: drill-down pages per level form the backbone
(clean, fast, and a natural fit for Next.js routes and future per-Event
export), with **inline expansion on the Timeline page** so the top level feels
like zooming rather than just clicking through.

| Route | View |
| --- | --- |
| `/` | **Landing** — list of Timelines (name + description); "+ New Timeline". |
| `/timelines/[id]` | **Timeline view** — header (name + description) and ordered Periods. Each Period **expands inline** to reveal its ordered Events. Drag-to-reorder, insert-between, "+ Add". |
| `/events/[id]` | **Event view** — ordered Scene cards; breadcrumb back to the Timeline. |
| `/scenes/[id]` | **Scene view** — rendered Markdown that reads like a play, with a clear visual link back to its Event. |

Routes are flat resource routes (IDs are unique). Breadcrumbs are computed by
walking the entity relations. There is no standalone Period page: the Period
level is experienced through inline expansion on the Timeline page.

## Components

- `TimelineList` — landing list of timelines.
- `TimelineView` — header plus ordered `PeriodCard`s; each `PeriodCard` expands
  to an inline ordered list of `EventCard`s. Hosts drag-reorder,
  insert-between, and "+ Add" affordances.
- `EventView` — ordered list of `SceneCard`s.
- `SceneView` — Markdown renderer for the scene "play", with a visual link to
  its Event.
- `EditDrawer` — reusable side-drawer form; fields vary by entity type.
- `InlineEditableText` — click-to-edit text for name/description; autosaves on
  blur with optimistic update.
- `MarkdownEditor` — Scene body editor (with preview), used in the drawer or on
  the Scene page.

## Editing model

A blend of inline and drawer editing:

- **Drawer forms** are the consistent default for **adding** any item, and for
  **editing a Scene** (the Markdown body and title want the room).
- **Inline editing** is used for the **name and description of Periods and
  Events** — the most frequent edits. Click a field, type, autosave on blur,
  with optimistic update and rollback on failure.

## Error handling

- `zod` validation on every create and edit.
- Inline edits are optimistic; on failure they roll back and surface a toast.
- Missing entities render a 404 page.

## Testing (TDD)

- **Unit tests** for the position/ordering logic (insert-between, reorder,
  renormalize) — the riskiest pure logic in the system.
- **Component tests** (Vitest + React Testing Library) for editing flows and
  Period expand/collapse.
- **Integration tests** for the CRUD and reorder Server Actions against a test
  SQLite database.
- A small number of **Playwright** end-to-end smoke tests covering the
  create → edit → read flow. Kept minimal in the first pass.

## UI tone

Clean, minimal, light base with a few fun accent colors for interactive
elements and level cues. The palette is intentionally **deferred**: the first
pass uses a neutral light base with a single accent, and a proper palette
exploration happens later against real rendered components (a much better
basis for the choice than abstract swatches). The nullable `tone` field
provides a natural hook for richer per-level color in the future.

## Decisions log

| # | Decision |
| --- | --- |
| 1 | **Ordering:** explicit manual order via float `position`; insert-between uses neighbor midpoint; drag-to-reorder; periodic renormalize. |
| 2 | **Tone:** reserved as a nullable enum on Period/Event/Scene; **not** in the UI for the first pass. |
| 3 | **Scene structure:** title + Markdown `body` + extensible JSON `metadata` (export frontmatter); no fixed "question" field. |
| 4 | **Stack:** Next.js full-stack (React/TS, Route Handlers/Server Actions) + SQLite + Prisma; single Docker container. |
| 5 | **Navigation:** hybrid — drill-down pages per level, with inline Event expansion on the Timeline page; Scene always a dedicated page. |
| 6 | **Editing:** drawer forms for adding items and editing Scenes; inline editing for Period/Event name & description. |
| 7 | **UI palette:** deferred; neutral light base + single accent for the first pass, full palette chosen later against real UI. |
