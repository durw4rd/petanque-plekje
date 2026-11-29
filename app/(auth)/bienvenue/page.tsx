import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { copy } from "@/lib/copy";
import { getSessionUser } from "@/lib/session";
import { safeNext } from "@/lib/site";

export const metadata: Metadata = { title: copy.auth.welcome.fr, robots: { index: false } };

export default function WelcomePage({ searchParams }: PageProps<"/bienvenue">) {
  return (
    <Suspense fallback={<div className="h-64" />}>
      <Welcome searchParams={searchParams} />
    </Suspense>
  );
}

async function Welcome({ searchParams }: Pick<PageProps<"/bienvenue">, "searchParams">) {
  const next = safeNext((await searchParams).next);
  const user = await getSessionUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  if (user.username) redirect(next);
  const suggested = (user.name || "").split(/\s+/)[0] ?? "";
  return <OnboardingForm next={next} defaultName={suggested.includes("@") ? "" : suggested} />;
}
