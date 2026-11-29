/**
 * Local seeding: `pnpm sync`
 * Pulls pétanque pitches and clubs from api.data.amsterdam.nl into the database.
 */
import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  const { db, pool } = await import("@/db");
  const { syncAmsterdamData, countRows } = await import("@/lib/amsterdam/sync");
  const started = performance.now();
  const summary = await syncAmsterdamData(db);
  console.log("Sync summary:", JSON.stringify(summary, null, 2));
  console.log("Rows now:", await countRows(db));
  console.log(`Done in ${Math.round(performance.now() - started)} ms`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
