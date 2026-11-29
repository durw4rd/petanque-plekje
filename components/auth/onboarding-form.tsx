"use client";

import { useActionState, useState } from "react";
import { saveProfile, type ProfileState } from "@/app/(auth)/bienvenue/actions";
import { cn } from "@/lib/cn";
import { Fr } from "@/components/ui/fr";
import { copy } from "@/lib/copy";

export function OnboardingForm({ next, defaultName }: { next: string; defaultName: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, null);
  const [name, setName] = useState(defaultName);
  const [username, setUsername] = useState(
    defaultName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z0-9_]/g, ""),
  );

  return (
    <form action={action}>
      <h1 className="text-4xl font-semibold">
        <Fr term={copy.auth.welcome} />
      </h1>
      <p className="mt-2 text-ink-2">Two quick things before your first game.</p>
      <input type="hidden" name="next" value={next} />

      <label className="mt-8 block">
        <span className="mb-1.5 block text-sm font-medium">What should we call you?</span>
        <input
          name="name"
          required
          autoComplete="given-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={cn(
            "h-12 w-full rounded-xl border bg-card px-4 text-[16px] focus:outline-none",
            state?.field === "name" ? "border-terra" : "border-line focus:border-ink/40",
          )}
        />
      </label>

      <label className="mt-5 block">
        <span className="mb-1.5 block text-sm font-medium">{copy.auth.chooseUsername}</span>
        <span className="flex h-12 items-center rounded-xl border border-line bg-card focus-within:border-ink/40">
          <span className="pl-4 text-ink-3">@</span>
          <input
            name="username"
            required
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
            className="h-full w-full rounded-xl bg-transparent pr-4 pl-1 text-[16px] focus:outline-none"
          />
        </span>
        <span className="mt-1.5 block text-sm text-ink-3">{copy.auth.usernameHelp}</span>
      </label>

      {state?.error && (
        <p className="mt-4 text-sm text-terra" role="alert">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-8 h-12 w-full rounded-full bg-terra font-semibold text-paper hover:bg-terra-dark disabled:opacity-60"
      >
        {pending ? "…" : <Fr term={copy.auth.continue} />}
      </button>
    </form>
  );
}
