/** Prints the imported spots: `pnpm tsx scripts/inspect.ts` */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const { pool } = await import("@/db");
  const r = await pool.query(
    "select slug, name, kind, pitch_count as n, surface, buurt, stadsdeel from spots where is_active order by stadsdeel, name",
  );
  console.table(r.rows);
  await pool.end();
}

main();
