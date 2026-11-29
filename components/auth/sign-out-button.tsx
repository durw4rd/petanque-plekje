"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { copy } from "@/lib/copy";

export function SignOutButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await authClient.signOut();
          router.push("/");
          router.refresh();
        })
      }
      className="h-9 shrink-0 rounded-full border border-line px-3.5 text-sm text-ink-2 hover:border-ink/30"
    >
      {copy.auth.signOut}
    </button>
  );
}
