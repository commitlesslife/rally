import { getPool } from "@/db";
import { purgeExpiredData } from "@/data/cleanup";

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not configured.");
    process.exit(1);
  }
  const r = await purgeExpiredData();
  console.log(
    `Cleanup complete: ${r.plans} plans, ${r.participants} participants, ${r.rateLimitRows} rate-limit rows, ${r.endedEvents} ended events removed.`,
  );
  await getPool()?.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
