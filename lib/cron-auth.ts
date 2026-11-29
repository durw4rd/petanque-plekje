import "server-only";

/** For owner-only route handlers (sync, moderation): `Authorization: Bearer $SYNC_SECRET` (or `$CRON_SECRET`). */
export function hasOwnerSecret(request: Request): boolean {
  const secret = process.env.SYNC_SECRET ?? process.env.CRON_SECRET;
  return Boolean(secret) && request.headers.get("authorization") === `Bearer ${secret}`;
}
