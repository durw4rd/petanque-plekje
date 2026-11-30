import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CrossDivider, GableLine } from "@/components/brand/gable-line";
import { Fr } from "@/components/ui/fr";
import { copy } from "@/lib/copy";

export const metadata: Metadata = {
  title: copy.privacy.title.en,
  description: "What Plekje stores about you, who can see it, and how to get it deleted.",
};

const { contact } = copy.privacy;
const mail = (
  <a className="text-gracht underline underline-offset-4" href={`mailto:${contact}`}>
    {contact}
  </a>
);

export default function PrivacyPage() {
  return (
    <div className="h-full overflow-y-auto">
      <article className="mx-auto max-w-xl px-5 pt-[calc(2rem+env(safe-area-inset-top))] pb-10 md:px-8 md:pt-12">
        <h1 className="text-4xl font-semibold">
          <Fr term={copy.privacy.title} />
        </h1>
        <p className="mt-2 text-sm text-ink-3">Privacy policy · last updated {copy.privacy.updated}</p>
        <p className="mt-4 text-lg leading-relaxed text-ink-2">
          Plekje is a personal, non-commercial project. It keeps only what it needs to run your account and your logbook, and never sells or
          shares your data for advertising. Questions, or a request to see or delete your data: {mail}.
        </p>

        <Section title="What Plekje stores">
          <li>
            <strong className="font-medium text-ink">Your account:</strong> your name, email address and the username you pick. If you sign
            in with Google, also your Google profile photo.
          </li>
          <li>
            <strong className="font-medium text-ink">What you add:</strong> reviews (a rating and an optional comment), the games you log
            (pitch, date, the names of the players you enter, scores, a comment and photos) and the players in your roster. Also any
            pitches you add to the map, the pitch descriptions you write and the pitch photos you upload, with a history of who changed
            what.
          </li>
          <li>
            <strong className="font-medium text-ink">Cookies:</strong> one keeps you signed in, one holds an anonymous ID that decides which
            features you see, and one remembers whether you picked the map or the list. No advertising or tracking cookies.
          </li>
        </Section>

        <Section title="What other people can see">
          <li>Reviews show your first name, username and profile photo.</li>
          <li>
            Pitches you add, pitch descriptions and pitch photos are public, credited to your @username (or your first name and
            initial if you haven&apos;t picked one). Photos are shrunk in your browser before upload, which also removes their
            location data.
          </li>
          <li>
            Games are public unless you mark them private. In a public game, players linked to a Plekje account appear by their
            @username; everyone else is shortened to a first name and initial.
          </li>
          <li>Private games and their photos are visible only to you and the players tagged in them.</li>
          <li>Your email address is never shown to anyone.</li>
        </Section>

        <Section title="Your location">
          <li>
            If you allow it, your browser&apos;s location is used on your device to sort pitches by distance and suggest the nearest one. It
            is not sent to Plekje or stored.
          </li>
        </Section>

        <Section title="Services Plekje uses">
          <li>Vercel: hosting and photo storage (Frankfurt, EU)</li>
          <li>
            Gemeente Amsterdam open data: when you add a pitch, its coordinates (not anything about you) are sent to look up the
            neighbourhood name
          </li>
          <li>Neon: the database (Frankfurt, EU)</li>
          <li>Resend: sends sign-in emails (Ireland, EU)</li>
          <li>Google: only if you sign in with Google</li>
          <li>LaunchDarkly (United States): feature switches; receives your account ID and username, or an anonymous ID, never your email</li>
          <li>OpenFreeMap: map tiles; like any site your browser loads from, it sees your IP address</li>
        </Section>

        <Section title="Keeping and deleting">
          <li>You can edit or delete your reviews and games at any time. Deleting a game deletes its photos too.</li>
          <li>
            You can delete the pitch photos you uploaded at any time. Pitches you added and descriptions you wrote stay on the map if
            you delete your account, without your name.
          </li>
          <li>Sign-in links expire after 10 minutes; a sign-in lasts 60 days.</li>
          <li>To delete your account and everything in it, email {mail}. It will be done within 30 days.</li>
        </Section>

        <Section title="Your rights">
          <li>You can ask to see, correct, export or delete your data at any time by emailing {mail}.</li>
          <li>
            If you are in the EU, you can also complain to your data protection authority; in the Netherlands, that is the{" "}
            <a
              className="text-gracht underline underline-offset-4"
              href="https://autoriteitpersoonsgegevens.nl/"
              target="_blank"
              rel="noopener"
            >
              Autoriteit Persoonsgegevens
            </a>
            .
          </li>
        </Section>

        <Link href="/a-propos" className="mt-10 inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper">
          <Fr term={copy.about.title} />
        </Link>
      </article>
      <GableLine className="h-32" />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <CrossDivider className="my-8" />
      <h2 className="text-xl font-semibold">{title}</h2>
      <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 leading-relaxed text-ink-2 marker:text-ink-3">{children}</ul>
    </section>
  );
}
