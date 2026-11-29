import Link from "next/link";
import { Fr } from "@/components/ui/fr";
import { LockIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";
import type { GameView, PlayerView, SessionView } from "@/lib/data/sessions";
import { formatDate, formatTime } from "@/lib/format";
import { isFanny, resultFor, viewerTeam } from "@/lib/stats";

/** The formats a session's games were played in, once each: "Doublette · Triplette". */
export function Formats({ games }: { games: GameView[] }) {
  const formats = [...new Set(games.map((g) => g.format))];
  return (
    <>
      {formats.map((f, i) => (
        <span key={f}>
          {i > 0 && " · "}
          <Fr term={copy.formats[f]} />
        </span>
      ))}
    </>
  );
}

function names(team: PlayerView[], viewerId?: string | null) {
  return team.map((p) => (viewerId && p.linkedUserId === viewerId ? copy.log.me : p.displayName)).join(", ");
}

export function GameRow({ game, viewerId, compact }: { game: GameView; viewerId?: string | null; compact?: boolean }) {
  const mine = viewerId ? viewerTeam(game, viewerId) : null;
  const result = viewerId ? resultFor(game, viewerId) : null;
  const aWon = game.scoreA > game.scoreB;
  const bWon = game.scoreB > game.scoreA;
  return (
    <div className={cn("grid grid-cols-[1fr_auto_1fr] items-center gap-3", compact ? "py-1.5" : "py-2.5")}>
      <span className={cn("min-w-0 text-sm leading-snug", mine === "a" ? "font-semibold text-ink" : "text-ink-2")}>
        {names(game.teamA, viewerId)}
      </span>
      <span className="flex flex-col items-center">
        <span className="numerals text-[1.6rem] leading-none font-semibold tracking-tight">
          <span className={aWon ? "text-ink" : "text-ink-3"}>{game.scoreA}</span>
          <span className="mx-1 text-ink-3">–</span>
          <span className={bWon ? "text-ink" : "text-ink-3"}>{game.scoreB}</span>
        </span>
        {(result || isFanny(game)) && (
          <span className="mt-1 flex gap-1">
            {result && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
                  result === "won" ? "bg-gracht text-paper" : result === "lost" ? "bg-paper-2 text-ink-2" : "bg-paper-2 text-ink-3",
                )}
              >
                <Fr term={result === "won" ? copy.session.won : result === "lost" ? copy.session.lost : copy.session.draw} />
              </span>
            )}
            {isFanny(game) && (
              <span className="rounded-full bg-terra px-2 py-0.5 text-[10px] font-semibold tracking-wide text-paper uppercase">
                <Fr term={copy.session.fanny} />
              </span>
            )}
          </span>
        )}
      </span>
      <span className={cn("min-w-0 text-right text-sm leading-snug", mine === "b" ? "font-semibold text-ink" : "text-ink-2")}>
        {names(game.teamB, viewerId)}
      </span>
    </div>
  );
}

export function SessionCard({
  session,
  viewerId,
  showSpot = true,
}: {
  session: SessionView;
  viewerId?: string | null;
  showSpot?: boolean;
}) {
  return (
    <Link
      href={`/sessions/${session.id}`}
      className="block rounded-2xl border border-line bg-card p-4 transition-colors hover:border-ink/25"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {showSpot && <p className="truncate font-medium">{session.spot.name}</p>}
          <p className="text-sm text-ink-3">
            {formatDate(session.playedAt)} · {formatTime(session.playedAt)} · <Formats games={session.games} />
          </p>
        </div>
        {session.visibility === "private" && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 text-xs text-ink-2">
            <LockIcon className="size-3.5" /> <Fr term={copy.session.private} />
          </span>
        )}
      </div>
      <div className="mt-2 divide-y divide-line/70">
        {session.games.slice(0, 3).map((g) => (
          <GameRow key={g.id} game={g} viewerId={viewerId} compact />
        ))}
        {session.games.length > 3 && (
          <p className="pt-2 text-center text-xs text-ink-3">+ {session.games.length - 3} more</p>
        )}
      </div>
      {session.comment && <p className="mt-2 line-clamp-2 text-sm text-ink-2 italic">“{session.comment}”</p>}
      {session.photos.length > 0 && (
        <div className="mt-3 flex gap-1.5">
          {session.photos.slice(0, 4).map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={p.id}
              src={`/api/photos/${p.id}`}
              alt=""
              loading="lazy"
              className={cn("size-16 rounded-xl object-cover", i === 3 && session.photos.length > 4 && "opacity-60")}
            />
          ))}
        </div>
      )}
    </Link>
  );
}

