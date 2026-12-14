import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";

export function getDb(d1: D1Database = env.DB) {
  return drizzle(d1, { schema });
}

export type Database = ReturnType<typeof getDb>;

export function executeD1Batch(
  db: Database,
  statements: BatchItem<"sqlite">[],
) {
  if (statements.length === 0) {
    throw new Error("يجب توفير استعلام واحد على الأقل لتنفيذ الدفعة");
  }
  return db.batch(
    statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]],
  );
}
