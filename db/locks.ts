import { sql } from "drizzle-orm";
import type { Db } from "./index";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Serializes the writers that pick spot slugs or check for nearby pitches: the Amsterdam sync
 * and players adding pitches. Held until the surrounding transaction ends.
 */
export function lockSpotWrites(tx: Tx) {
  return tx.execute(sql`select pg_advisory_xact_lock(hashtext('plekje:spot-writes'))`);
}
