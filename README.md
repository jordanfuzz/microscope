# Microscope

An authoring and worldbuilding tool based on the history-building RPG "Microscope" by Ben Robbins. This removes the game-like aspects of that RPG and instead focuses on the Period/Event/Scene storytelling structure. This will be a web application that allows a user to view and edit a timeline of events.

## Database backups

The local database is a single SQLite file (`prisma/dev.db`). Two npm scripts make it easy to snapshot and restore it. Backups are written to `C:\Users\jorda\Documents\Microscope Backups` (outside the repo, so `prisma migrate reset` won't touch them).

### Back up

```bash
npm run db:backup
```

Writes a timestamped, transactionally-consistent snapshot (via SQLite's `VACUUM INTO`, so it's safe even while the dev server is writing). Nothing is ever overwritten — each run creates a new `dev-<timestamp>.db` file.

### Restore

Stop the dev server first, since restoring replaces `dev.db` underneath a running app. Before overwriting, the current database is saved to a `pre-restore-<timestamp>.db` file, so a mistaken restore is always recoverable.

```bash
npm run db:restore              # restore the most recent backup
npm run db:restore -- <file>    # restore a specific backup by filename
npm run db:restore -- --list    # list available backups
```