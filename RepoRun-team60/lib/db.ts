import { PrismaClient } from "@demo/accounts";
const g = globalThis as typeof globalThis & { db?: PrismaClient };
export const db = (g.db ??= new PrismaClient());
export const log = (actor: string, action: string, target?: number) =>
  db.auditLog.create({ data: { actor, action, target } });
