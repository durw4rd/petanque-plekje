/** Dev: lists users and their self players. `pnpm tsx scripts/inspect-users.ts` */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const { pool } = await import("@/db");
  const users = await pool.query("select id, name, username, display_username, email_verified from \"user\" order by created_at");
  console.table(users.rows.map((u) => ({ ...u, id: u.id.slice(0, 8) })));
  const players = await pool.query("select display_name, is_self, linked_user_id is not null as linked from players");
  console.table(players.rows);
  await pool.end();
}

main();
