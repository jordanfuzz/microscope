// Create a consistent snapshot of the local SQLite database.
//
//   npm run db:backup
//
// Uses SQLite's `VACUUM INTO`, which writes a transactionally-consistent copy
// even if the dev server is mid-write — something a plain file copy can't
// guarantee. Backups are timestamped so nothing is ever overwritten.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { BACKUP_DIR, BACKUP_PREFIX, getDbPath, timestamp, toSqlitePath } from './_db-config.mjs'

const dbPath = getDbPath()

// Point Prisma at the dev database (a bare `node` run doesn't load .env).
process.env.DATABASE_URL ||= `file:${toSqlitePath(dbPath)}`

const { PrismaClient } = await import('@prisma/client')

mkdirSync(BACKUP_DIR, { recursive: true })
const target = join(BACKUP_DIR, `${BACKUP_PREFIX}${timestamp()}.db`)

const prisma = new PrismaClient()
try {
  await prisma.$executeRawUnsafe(`VACUUM INTO '${toSqlitePath(target)}'`)
} finally {
  await prisma.$disconnect()
}

console.log(`✓ Backup written: ${target}`)
