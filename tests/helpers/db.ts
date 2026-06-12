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
