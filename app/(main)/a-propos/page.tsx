import type { Metadata } from "next";
import Link from "next/link";
import { CrossDivider, GableLine } from "@/components/brand/gable-line";
import { LogoMark } from "@/components/brand/logo-mark";
import { Fr } from "@/components/ui/fr";
import { copy } from "@/lib/copy";
import { lexiconGroups } from "@/lib/lexicon";

export const metadata: Metadata = { title: copy.about.title.en };

export default function AboutPage() {
  return (
    <div className="h-full overflow-y-auto">
      <article className="mx-auto max-w-xl px-5 pt-[calc(2rem+env(safe-area-inset-top))] pb-10 md:px-8 md:pt-12">
        <LogoMark className="h-16 w-auto" />
        <h1 className="mt-6 text-4xl font-semibold">
          <Fr term={copy.about.title} />
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-2">
          Plekje (Dutch for &ldquo;little spot&rdquo;) shows every public pétanque pitch in Amsterdam on one map. Sign in to rate pitches,
          add missing ones, and keep a <Fr term={copy.nav.carnet} lower /> of your games.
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
          <li>Community pitches, descriptions and photos come from Plekje players.</li>
        </ul>
        <CrossDivider className="my-10" />
        <section id="lexique" className="scroll-mt-8">
          <h2 className="text-xl font-semibold">
            <Fr term={copy.about.lexicon} />
          </h2>
          <p className="mt-1 text-sm text-ink-3">{copy.about.lexiconHelp}</p>
          {lexiconGroups().map((group) => (
            <div key={group.title} className="mt-6">
              <h3 className="font-sans text-[11px] font-medium tracking-[0.16em] text-ink-3 uppercase">
                {group.title}
              </h3>
              <dl className="mt-2 divide-y divide-line/70 border-y border-line/70">
                {group.terms.map((t) => (
                  <div key={t.fr} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-2.5">
                    <dt lang="fr" className="font-medium">
                      {t.fr}
                    </dt>
                    <dd className="text-ink-2">
                      {t.en}
                      {t.note && <span className="block text-sm text-ink-3">{t.note}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </section>
        <p className="mt-6 text-sm text-ink-3">{copy.about.notOfficial}</p>
        <p className="mt-2 text-sm text-ink-3">
          <Link href="/confidentialite" className="underline underline-offset-4">
            {copy.privacy.link}: what Plekje stores and how to delete it
          </Link>
        </p>
        <Link href="/" className="mt-8 inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper">
          <Fr term={copy.letsPlay} />
        </Link>
      </article>
      <GableLine className="h-32" />
    </div>
  );
}
