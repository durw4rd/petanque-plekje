import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { plekjePool?: Pool };

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Run `vercel env pull --yes`.");
  }
  // Neon URLs say `sslmode=require`; pg treats that as verify-full anyway, so say so and skip the warning.
  const url = connectionString.replace(/sslmode=(require|prefer|verify-ca)/, "sslmode=verify-full");
  return new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 5_000 });
}

const pool = globalForDb.plekjePool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.plekjePool = pool;

// Lets Fluid Compute close idle connections before an instance is suspended.
attachDatabasePool(pool);

export const db = drizzle(pool, { schema, casing: "snake_case" });
export type Db = typeof db;
export { pool };
