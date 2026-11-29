import "server-only";
import { headers } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { auth } from "@/lib/auth";

export type SessionUser = {
  id: string;
  name: string;
  username: string | null;
  image: string | null;
};

/** The signed-in user, read once per request. Reads headers, so call it inside a Suspense boundary. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Session checks compare expiry times (Date.now()), so this always runs at request time.
  await connection();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const u = session.user as typeof session.user & { username?: string | null };
  return { id: u.id, name: u.name, username: u.username ?? null, image: u.image ?? null };
});

/** For server actions and route handlers that must be signed in. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AuthError();
  return user;
}

export class AuthError extends Error {
  constructor() {
    super("Not signed in");
    this.name = "AuthError";
  }
}
