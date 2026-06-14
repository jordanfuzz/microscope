// Restore the local SQLite database from a backup.
//
//   npm run db:restore              # restore the most recent backup
//   npm run db:restore -- <file>    # restore a specific backup by filename
//   npm run db:restore -- --list    # list available backups
//
// Stop the dev server first — restoring replaces dev.db underneath it. The
// current database is snapshotted to a `pre-restore-*` file before being
// overwritten, so a mistaken restore is always recoverable.
import { copyFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { BACKUP_DIR, BACKUP_PREFIX, getDbPath, timestamp } from './_db-config.mjs'

const arg = process.argv[2]
const dbPath = getDbPath()

if (!existsSync(BACKUP_DIR)) {
  console.error(`No backup directory yet (${BACKUP_DIR}). Run "npm run db:backup" first.`)
  process.exit(1)
}

const backups = readdirSync(BACKUP_DIR)
  .filter((f) => f.startsWith(BACKUP_PREFIX) && f.endsWith('.db'))
  .sort() // timestamps are zero-padded ISO, so lexical order == chronological

if (arg === '--list') {
  console.log(backups.length ? backups.join('\n') : 'No backups found.')
  process.exit(0)
}

if (!backups.length) {
  console.error('No backups found. Run "npm run db:backup" first.')
  process.exit(1)
}

let chosen
if (arg) {
  chosen = backups.find((f) => f === arg)
  if (!chosen) {
    console.error(`Backup not found: ${arg}\n\nAvailable:\n${backups.join('\n')}`)
    process.exit(1)
  }
} else {
  chosen = backups[backups.length - 1] // most recent
}

// Safety snapshot of the current database before overwriting it.
if (existsSync(dbPath)) {
  const safety = join(BACKUP_DIR, `pre-restore-${timestamp()}.db`)
  copyFileSync(dbPath, safety)
  console.log(`• Current database saved to: ${safety}`)
}

copyFileSync(join(BACKUP_DIR, chosen), dbPath)
console.log(`✓ Restored ${chosen} → ${dbPath}`)
