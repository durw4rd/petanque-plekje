"use client";

import Link from "next/link";
import { useState } from "react";
import { GoogleIcon } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";
import { Fr } from "@/components/ui/fr";
import { copy } from "@/lib/copy";

type Props = { next: string; google: boolean; magicLink: boolean };

export function SignInCard({ next, google, magicLink }: Props) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const callbackURL = `/bienvenue?next=${encodeURIComponent(next)}`;

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    const { error } = await authClient.signIn.magicLink({ email, callbackURL });
    if (error) {
      setStatus("error");
      setError(error.message ?? "Something went wrong. Try again.");
    } else setStatus("sent");
  };

  return (
    <div>
      <h1 className="text-4xl font-semibold">
        <Fr term={copy.auth.welcome} />
      </h1>
      <p className="mt-2 text-ink-2">
        {copy.auth.signInHelp.before} <Fr term={copy.nav.carnet} lower /> {copy.auth.signInHelp.after}
      </p>

      <div className="mt-8 flex flex-col gap-3">
        {google && (
          <button
            type="button"
            onClick={() => authClient.signIn.social({ provider: "google", callbackURL })}
            className="flex h-12 items-center justify-center gap-3 rounded-full border border-ink/15 bg-card font-medium shadow-sm transition-colors hover:border-ink/30"
          >
            <GoogleIcon className="size-5" />
            {copy.auth.google}
          </button>
        )}

        {google && magicLink && (
          <div className="my-1 flex items-center gap-3 text-xs text-ink-3">
            <span className="h-px flex-1 bg-line" /> ou <span className="h-px flex-1 bg-line" />
          </div>
        )}

        {magicLink &&
          (status === "sent" ? (
            <p className="rounded-2xl border border-gracht/20 bg-gracht-soft px-4 py-4 text-sm text-gracht" role="status">
              {copy.auth.linkSent}
            </p>
          ) : (
            <form onSubmit={sendLink} className="flex flex-col gap-3">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">{copy.auth.email}</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={copy.auth.emailPlaceholder}
                  className="h-12 w-full rounded-xl border border-line bg-card px-4 text-[16px] placeholder:text-ink-3 focus:border-ink/40 focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={status === "sending"}
                className="h-12 rounded-full bg-terra font-semibold text-paper transition-colors hover:bg-terra-dark disabled:opacity-60"
              >
                {status === "sending" ? "…" : copy.auth.sendLink}
              </button>
              {error && (
                <p className="text-sm text-terra" role="alert">
                  {error}
                </p>
              )}
            </form>
          ))}

        {!google && !magicLink && <p className="text-sm text-ink-2">Sign-in is closed for the moment.</p>}

        <p className="text-center text-xs text-ink-3">
          <Link href="/confidentialite" className="underline underline-offset-4">
            {copy.privacy.link}
          </Link>
        </p>
      </div>
    </div>
  );
}
