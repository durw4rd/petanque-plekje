import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AddSpotForm } from "@/components/spots/add-spot-form";
import { Fr } from "@/components/ui/fr";
import { copy } from "@/lib/copy";
import { getSpots } from "@/lib/data/spots";
import { getSessionUser } from "@/lib/session";
import { contributionsEnabled, mapStyleFlag } from "@/flags";

export const metadata: Metadata = { title: copy.addSpot.title.en, robots: { index: false } };

/** Add a pitch the city's data doesn't list. `?then=partie` returns to the log flow with it picked. */
export default function NewSpotPage({ searchParams }: PageProps<"/terrain/nouveau">) {
  return (
    <div className="h-full overflow-y-auto">
      <Suspense fallback={<div className="mx-auto mt-16 h-72 max-w-xl rounded-2xl bg-paper-2" />}>
        <NewSpot searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewSpot({ searchParams }: Pick<PageProps<"/terrain/nouveau">, "searchParams">) {
  const [params, user, enabled] = await Promise.all([searchParams, getSessionUser(), contributionsEnabled()]);
  const then = params.then === "partie" ? "partie" : null;

  if (!enabled) return <Message>{copy.addSpot.paused}</Message>;
  if (!user) {
    const back = `/terrain/nouveau${then ? "?then=partie" : ""}`;
    return (
      <Message>
        <Link
          href={`/sign-in?next=${encodeURIComponent(back)}`}
          className="inline-flex h-12 items-center rounded-full bg-terra px-6 font-sans text-base font-semibold text-paper not-italic hover:bg-terra-dark"
        >
          {copy.addSpot.signIn}
        </Link>
      </Message>
    );
  }

  const [spots, styleKey] = await Promise.all([getSpots(), mapStyleFlag()]);
  return <AddSpotForm spots={spots} styleKey={styleKey} then={then} />;
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-16 max-w-sm px-6 text-center">
      <h1 className="text-3xl font-semibold">
        <Fr term={copy.addSpot.title} />
      </h1>
      <div className="mt-4 font-display text-lg text-ink-2 italic">{children}</div>
    </div>
  );
}
