"use server";

import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { players, user as userTable } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getSessionUser } from "@/lib/session";
import { safeNext } from "@/lib/site";
import { usernameInput } from "@/lib/validation";
import { z } from "zod";

export type ProfileState = { error?: string; field?: "name" | "username" } | null;

const nameInput = z.string().trim().min(1, "What should we call you?").max(40);

export async function saveProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const me = await getSessionUser();
  if (!me) redirect("/sign-in");

  const name = nameInput.safeParse(formData.get("name"));
  if (!name.success) return { error: name.error.issues[0].message, field: "name" };
  const username = usernameInput.safeParse(formData.get("username"));
  if (!username.success) return { error: username.error.issues[0].message, field: "username" };

  const taken = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(eq(userTable.username, username.data))
    .limit(1);
  if (taken[0] && taken[0].id !== me.id) return { error: "That username is taken.", field: "username" };

  await auth.api.updateUser({
    headers: await headers(),
    body: { name: name.data, username: username.data, displayUsername: username.data },
  });
  // Keep the user's own "Moi" player in step with their name.
  await db
    .update(players)
    .set({ displayName: name.data })
    .where(and(eq(players.ownerUserId, me.id), eq(players.isSelf, true)));

  redirect(safeNext(formData.get("next") as string | null));
}
