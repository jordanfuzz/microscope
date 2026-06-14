// Shared configuration for the db backup/restore scripts.
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

export const PROJECT_ROOT = resolve(here, '..')
export const PRISMA_DIR = join(PROJECT_ROOT, 'prisma')

// Where backups live. A static location outside the repo so snapshots are
// never tangled with version control or wiped by a `prisma migrate reset`.
export const BACKUP_DIR = 'C:\\Users\\jorda\\Documents\\Microscope Backups'

// Prefix for the backup files this tool creates (lets restore ignore the
// `pre-restore-*` safety snapshots when picking "the latest backup").
export const BACKUP_PREFIX = 'dev-'

// Resolve the absolute path to the local SQLite database file. Prisma resolves
// a relative `file:` url (e.g. `file:./dev.db`) relative to the prisma/ dir.
export function getDbPath() {
  const filePart = readDatabaseUrl().replace(/^file:/, '')
  return resolve(PRISMA_DIR, filePart)
}

function readDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL
  const content = readFileSync(join(PROJECT_ROOT, '.env'), 'utf8')
  const match = content.match(/^DATABASE_URL\s*=\s*"?([^"\n]+)"?/m)
  if (!match) throw new Error('DATABASE_URL not set in environment or .env')
  return match[1].trim()
}

// A filesystem-safe timestamp like 2026-06-14_12-30-45-123 (sorts lexically).
export function timestamp() {
  return new Date().toISOString().replace('T', '_').replace(/[:.]/g, '-').replace('Z', '')
}

// SQLite reads paths from string literals; normalise to forward slashes (valid
// on Windows) and escape single quotes for safe interpolation.
export function toSqlitePath(p) {
  return p.replace(/\\/g, '/').replace(/'/g, "''")
}
