"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteSession, untagMe } from "@/app/(main)/partie/actions";
import { copy } from "@/lib/copy";

export function OwnerActions({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      <Link
        href={`/sessions/${sessionId}/modifier`}
        className="flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium hover:border-ink/30"
      >
        {copy.session.edit}
      </Link>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(copy.session.deleteConfirm)) return;
          start(async () => {
            const res = await deleteSession(sessionId);
            if (res.ok) {
              router.push("/carnet");
              router.refresh();
            } else alert(res.error);
          });
        }}
        className="h-10 rounded-full px-4 text-sm text-ink-3 hover:bg-paper-2 hover:text-terra"
      >
        {copy.session.delete}
      </button>
    </div>
  );
}

export function UntagButton({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await untagMe(sessionId);
          router.push("/carnet");
          router.refresh();
        })
      }
      className="h-10 rounded-full border border-ink/15 px-4 text-sm text-ink-2 hover:border-ink/30"
    >
      {copy.session.removeMe}
    </button>
  );
}
