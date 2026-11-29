import Link from "next/link";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/cn";
import { LogoMark } from "./logo-mark";

type Props = {
  size?: "sm" | "md" | "lg";
  tagline?: boolean;
  href?: string | null;
  className?: string;
};

const sizes = {
  sm: { mark: "h-7", word: "text-[1.35rem]", tag: "text-[0.7rem]" },
  md: { mark: "h-9", word: "text-[1.75rem]", tag: "text-xs" },
  lg: { mark: "h-16", word: "text-5xl", tag: "text-base" },
};

export function Wordmark({ size = "md", tagline = false, href = "/", className }: Props) {
  const s = sizes[size];
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={cn(s.mark, "w-auto shrink-0")} />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display font-semibold tracking-tight text-ink", s.word)}>{copy.appName}</span>
        {tagline && (
          <span className={cn("mt-1 font-display italic text-ink-2", s.tag)}>{copy.tagline}</span>
        )}
      </span>
    </span>
  );
  if (!href) return content;
  return (
    <Link href={href} aria-label={`${copy.appName}, home`} className="rounded-lg">
      {content}
    </Link>
  );
}
