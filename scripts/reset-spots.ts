/**
 * Dev only: empties the spots and clubs tables so slugs are rebuilt by the next sync.
 * Refuses to run when any review, session, player-added pitch, pitch photo or pitch edit exists.
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const { pool } = await import("@/db");
  const { rows } = await pool.query(
    `select (select count(*) from reviews)::int + (select count(*) from play_sessions)::int as n,
            (select count(*) from spots where source = 'community')::int as community,
            (select count(*) from spot_photos)::int + (select count(*) from spot_edits)::int as contributions`,
  );
  if (rows[0].n > 0) throw new Error("Spots have reviews or sessions; not resetting.");
  if (rows[0].community > 0) throw new Error("Players added pitches the city doesn't list; not resetting.");
  if (rows[0].contributions > 0) throw new Error("Pitches have player photos or edits; not resetting.");
  await pool.query("truncate spots, clubs cascade");
  console.log("spots and clubs emptied");
  await pool.end();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
