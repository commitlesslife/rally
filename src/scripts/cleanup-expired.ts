import { lt, or, eq } from "drizzle-orm";
import { getDb, getPool } from "@/db";
import { plans, participants } from "@/db/schema";

async function main() {
  const db = getDb();
  if (!db) {
    console.error("DATABASE_URL is not configured.");
    process.exit(1);
  }

  const now = new Date();
  const deletedPlans = await db
    .delete(plans)
    .where(or(lt(plans.expiresAt, now), eq(plans.status, "deleted")))
    .returning({ id: plans.id });

  const deletedParticipants = await db
    .delete(participants)
    .where(lt(participants.deletedAt, now))
    .returning({ id: participants.id });

  console.log(
    `Cleanup complete: removed ${deletedPlans.length} expired/deleted plans and ${deletedParticipants.length} soft-deleted participant records.`,
  );
  await getPool()?.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
