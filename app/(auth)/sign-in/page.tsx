import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignInCard } from "@/components/auth/sign-in-card";
import { authMethods } from "@/lib/auth";
import { copy } from "@/lib/copy";
import { getSessionUser } from "@/lib/session";
import { safeNext } from "@/lib/site";
import { authProviders } from "@/flags";

export const metadata: Metadata = { title: copy.auth.signIn.fr, robots: { index: false } };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <Suspense fallback={<div className="h-64" />}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const next = safeNext((await searchParams).next);
  const [user, flags] = await Promise.all([getSessionUser(), authProviders()]);
  if (user) redirect(next);
  return <SignInCard next={next} google={flags.google && authMethods.google} magicLink={flags.magicLink && authMethods.magicLink} />;
}
