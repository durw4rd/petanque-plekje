import Link from "next/link";
import { GableLine } from "@/components/brand/gable-line";
import { LogoMark } from "@/components/brand/logo-mark";
import { Fr } from "@/components/ui/fr";
import { copy } from "@/lib/copy";

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-paper px-6 pb-40 text-center">
      <LogoMark className="h-16 w-auto" />
      <h1 className="mt-6 text-4xl font-semibold">
        <Fr term={copy.notFound} />
      </h1>
      <p className="mt-3 max-w-xs text-ink-2">That boule rolled off the pitch. The page you were looking for isn&apos;t here.</p>
      <Link href="/" className="mt-8 inline-flex h-12 items-center rounded-full bg-terra px-6 font-semibold text-paper">
        Back to the map
      </Link>
      <GableLine className="pointer-events-none absolute inset-x-0 bottom-0 h-32" />
    </div>
  );
}
