/**
 * Restore a backup made by `npm run db:backup` into an EMPTY database
 * (for example a fresh Supabase project after running `npm run db:migrate`).
 *
 *   npm run db:restore -- .data/backups/rally-<timestamp>.json.gz             # dry run: shows what it would do
 *   npm run db:restore -- .data/backups/rally-<timestamp>.json.gz --confirm   # actually restores
 *
 * Refuses to touch any table that already has rows, so it can't overwrite live data.
 * Runs in one transaction: all tables restore, or nothing does.
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Client } from "pg";
import { BACKUP_TABLES, type BackupFile } from "./db-backup";

const CHUNK = 500;

async function main() {
  const fileArg = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const confirm = process.argv.includes("--confirm");
  if (!fileArg) throw new Error("Usage: npm run db:restore -- <backup.json.gz> [--confirm]");
  const url = process.env.DIRECT_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("Set DIRECT_DATABASE_URL (or DATABASE_URL) first.");

  const backup = JSON.parse(gunzipSync(readFileSync(fileArg)).toString("utf8")) as BackupFile;
  if (backup.format !== "rally-backup/v1") throw new Error(`Unknown backup format: ${String(backup.format)}`);
  console.log(`Backup from ${backup.createdAt}`);

  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    const nonEmpty: string[] = [];
    for (const table of BACKUP_TABLES) {
      const { rows } = await client.query(`SELECT count(*)::int AS n FROM "${table}"`);
      if ((rows[0] as { n: number }).n > 0) nonEmpty.push(table);
    }
    if (nonEmpty.length) {
      throw new Error(`Refusing to restore: these tables already have rows: ${nonEmpty.join(", ")}.`);
    }
    for (const table of BACKUP_TABLES) console.log(`  ${table.padEnd(20)} ${backup.counts[table] ?? 0} rows`);
    if (!confirm) {
      console.log("Dry run only. Re-run with --confirm to restore.");
      return;
    }

    await client.query("BEGIN");
    for (const table of BACKUP_TABLES) {
      const rows = backup.tables[table] ?? [];
      for (let i = 0; i < rows.length; i += CHUNK) {
        // json_populate_recordset casts each JSON row to the table's own column types.
        await client.query(
          `INSERT INTO "${table}" SELECT * FROM json_populate_recordset(NULL::"${table}", $1::json)`,
          [JSON.stringify(rows.slice(i, i + CHUNK))],
        );
      }
    }
    await client.query("COMMIT");
    console.log("Restore complete.");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(String(err).replace(/postgres(ql)?:\/\/\S+/g, "<database url>"));
  process.exit(1);
});
