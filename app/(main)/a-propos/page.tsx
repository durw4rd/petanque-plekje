import type { Metadata } from "next";
import Link from "next/link";
import { CrossDivider, GableLine } from "@/components/brand/gable-line";
import { LogoMark } from "@/components/brand/logo-mark";
import { copy } from "@/lib/copy";

export const metadata: Metadata = { title: copy.about.title };

export default function AboutPage() {
  return (
    <div className="h-full overflow-y-auto">
      <article className="mx-auto max-w-xl px-5 pt-[calc(2rem+env(safe-area-inset-top))] pb-10 md:px-8 md:pt-12">
        <LogoMark className="h-16 w-auto" />
        <h1 className="mt-6 text-4xl font-semibold">{copy.about.title}</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-2">
          Plekje (Dutch for &ldquo;a little spot&rdquo;) puts every public pétanque pitch in Amsterdam on one map, and gives you a
          carnet to keep your games in: who played, who won, and the photos.
        </p>
        <p className="mt-4 leading-relaxed text-ink-2">
          The mark is three boules in a column, a nod to the three crosses of Amsterdam&apos;s arms and to the three players of a
          triplette. The cochonnet waits beside them.
        </p>
        <CrossDivider className="my-10" />
        <h2 className="text-xl font-semibold">Sources</h2>
        <ul className="mt-3 flex flex-col gap-2 text-ink-2">
          <li>
            {copy.about.data}.{" "}
            <a className="text-gracht underline underline-offset-4" href="https://data.amsterdam.nl/" target="_blank" rel="noopener">
              data.amsterdam.nl
            </a>
          </li>
          <li>
            {copy.about.map}.{" "}
            <a className="text-gracht underline underline-offset-4" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">
              openstreetmap.org/copyright
            </a>
          </li>
          <li>Pitch details are refreshed from the city&apos;s data every night.</li>
        </ul>
        <p className="mt-6 text-sm text-ink-3">{copy.about.notOfficial}</p>
        <p className="mt-2 text-sm text-ink-3">
          <Link href="/confidentialite" className="underline underline-offset-4">
            {copy.privacy.link}: what Plekje stores and how to delete it
          </Link>
        </p>
        <Link href="/" className="mt-8 inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper">
          Allez, on joue ?
        </Link>
      </article>
      <GableLine className="h-32" />
    </div>
  );
}
