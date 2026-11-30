import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LogFlow } from "@/components/sessions/log-flow";
import { copy } from "@/lib/copy";
import { getUserReviews } from "@/lib/data/reviews";
import { getRoster } from "@/lib/data/sessions";
import { getSpots } from "@/lib/data/spots";
import { getSessionUser } from "@/lib/session";
import { reviewsEnabled, sessionLoggingEnabled, sessionSettings } from "@/flags";

export const metadata: Metadata = { title: copy.log.title.en, robots: { index: false } };

export default function NewSessionPage({ searchParams }: PageProps<"/partie/nouvelle">) {
  return (
    <div className="h-full overflow-y-auto">
      <Suspense fallback={<div className="mx-auto mt-10 h-8 w-56 max-w-xl rounded-lg bg-paper-2" />}>
        <NewSession searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewSession({ searchParams }: Pick<PageProps<"/partie/nouvelle">, "searchParams">) {
  const params = await searchParams;
  const spotSlug = typeof params.spot === "string" ? params.spot : null;
  const user = await getSessionUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/partie/nouvelle${spotSlug ? `?spot=${spotSlug}` : ""}`)}`);
  if (!user.username) redirect(`/bienvenue?next=${encodeURIComponent(`/partie/nouvelle${spotSlug ? `?spot=${spotSlug}` : ""}`)}`);

  const [enabled, settings, spots, roster, myReviews, reviewsOn] = await Promise.all([
    sessionLoggingEnabled(),
    sessionSettings(),
    getSpots(),
    getRoster(user.id),
    getUserReviews(user.id),
    reviewsEnabled(),
  ]);
  if (!enabled) {
    return <p className="mx-auto mt-16 max-w-sm px-6 text-center font-display text-lg text-ink-2 italic">{copy.log.disabled}</p>;
  }
  return (
    <LogFlow
      spots={spots.map(({ id, slug, name, buurt, lat, lng }) => ({ id, slug, name, buurt, lat, lng }))}
      roster={roster}
      settings={settings}
      initialSpotSlug={spotSlug}
      myReviews={myReviews}
      reviewsEnabled={reviewsOn}
    />
  );
}
