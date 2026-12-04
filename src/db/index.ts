import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

let pool: Pool | null = null;
let activeConnectionString: string | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) return null;

  if (!pool || activeConnectionString !== connectionString) {
    if (pool) {
      void pool.end().catch(() => {});
    }
    activeConnectionString = connectionString;
    pool = new Pool({
      connectionString,
      // Serverless (Vercel Fluid) shares one pool per instance; keep it small and
      // point DATABASE_URL at the Supabase transaction pooler (port 6543).
      max: Number(process.env.DATABASE_POOL_MAX ?? 5),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 3_000,
    });
  }
  return pool;
}

export function getDb() {
  const activePool = getPool();
  if (!activePool) return null;
  return drizzle(activePool, { schema });
}

export type DbClient = NonNullable<ReturnType<typeof getDb>>;
