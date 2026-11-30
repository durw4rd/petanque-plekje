import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { LogFlow } from "@/components/sessions/log-flow";
import { getUserReviews } from "@/lib/data/reviews";
import { getRoster, getSessionForViewer } from "@/lib/data/sessions";
import { getSpots } from "@/lib/data/spots";
import { getSessionUser } from "@/lib/session";
import { reviewsEnabled, sessionSettings } from "@/flags";

export const metadata: Metadata = { title: "Modifier la partie", robots: { index: false } };

export default function EditSessionPage({ params }: PageProps<"/sessions/[id]/modifier">) {
  return (
    <div className="h-full overflow-y-auto">
      <Suspense fallback={null}>
        <EditSession params={params} />
      </Suspense>
    </div>
  );
}

async function EditSession({ params }: Pick<PageProps<"/sessions/[id]/modifier">, "params">) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect(`/sign-in?next=/sessions/${id}/modifier`);
  const access = await getSessionForViewer(id, user.id);
  if (!access?.canEdit) notFound();
  const [spots, roster, settings, myReviews, reviewsOn] = await Promise.all([
    getSpots(),
    getRoster(user.id),
    sessionSettings(),
    getUserReviews(user.id),
    reviewsEnabled(),
  ]);
  const s = access.session;
  const first = s.games[0];
  const teams: Record<string, "a" | "b"> = {};
  first?.teamA.forEach((p) => (teams[p.id] = "a"));
  first?.teamB.forEach((p) => (teams[p.id] = "b"));
  return (
    <LogFlow
      spots={spots.map(({ id, slug, name, buurt, lat, lng }) => ({ id, slug, name, buurt, lat, lng }))}
      roster={roster}
      settings={settings}
      myReviews={myReviews}
      reviewsEnabled={reviewsOn}
      editing={{
        sessionId: s.id,
        spotId: s.spot.id,
        playedAt: s.playedAt,
        visibility: s.visibility,
        comment: s.comment,
        teams,
        games: s.games.map((g) => ({ scoreA: g.scoreA, scoreB: g.scoreB })),
      }}
    />
  );
}
