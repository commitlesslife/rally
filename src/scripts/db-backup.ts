/**
 * Back up the Rally database to a local, git-ignored file.
 *
 *   npm run db:backup                       # -> .data/backups/rally-<timestamp>.json.gz
 *   npm run db:backup -- --out=some/dir     # custom folder
 *
 * Uses DIRECT_DATABASE_URL (falls back to DATABASE_URL). Every table except
 * rate_limits (throwaway counters) is saved as JSON rows, gzip-compressed.
 * Keep backups private: they contain plan data. Don't commit or upload them
 * anywhere public (that's why this doesn't run in CI on a public repo).
 * Restore with `npm run db:restore`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { Client } from "pg";

/** Parent tables first, so a restore can insert in this order. */
export const BACKUP_TABLES = [
  "cities",
  "localities",
  "sources",
  "venues",
  "destinations",
  "activities",
  "catalog_candidates",
  "travel_times",
  "plans",
  "participants",
  "feedback",
  "catalog_reports",
] as const;

export interface BackupFile {
  format: "rally-backup/v1";
  createdAt: string;
  counts: Record<string, number>;
  tables: Record<string, unknown[]>;
}

async function main() {
  const url = process.env.DIRECT_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("Set DIRECT_DATABASE_URL (or DATABASE_URL) first, e.g. from .env.");
  const outArg = process.argv.find((a) => a.startsWith("--out="));
  const dir = outArg ? outArg.slice("--out=".length) : path.join(".data", "backups");

  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();
  const file: BackupFile = { format: "rally-backup/v1", createdAt: new Date().toISOString(), counts: {}, tables: {} };
  try {
    for (const table of BACKUP_TABLES) {
      // Table names come from the fixed list above, never from input.
      const { rows } = await client.query(`SELECT * FROM "${table}"`);
      file.tables[table] = rows;
      file.counts[table] = rows.length;
    }
  } finally {
    await client.end();
  }

  mkdirSync(dir, { recursive: true });
  const stamp = file.createdAt.replace(/[:.]/g, "-");
  const out = path.join(dir, `rally-${stamp}.json.gz`);
  writeFileSync(out, gzipSync(JSON.stringify(file)));
  console.log(`Backed up to ${out}`);
  for (const [t, n] of Object.entries(file.counts)) console.log(`  ${t.padEnd(20)} ${n}`);
}

if (process.argv[1]?.includes("db-backup")) {
  main().catch((err) => {
    console.error(String(err).replace(/postgres(ql)?:\/\/\S+/g, "<database url>"));
    process.exit(1);
  });
}
