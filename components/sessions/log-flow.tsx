"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { attachPhotos, lookupUsername, saveSession } from "@/app/(main)/partie/actions";
import { BoulePicker } from "@/components/reviews/boule-picker";
import { Fr } from "@/components/ui/fr";
import { CameraIcon, ChevronLeft, CloseIcon, LockIcon, PlusIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { copy, textOf } from "@/lib/copy";
import type { MyReview } from "@/lib/data/reviews";
import type { RosterPlayer } from "@/lib/data/sessions";
import { formatDistance, haversine } from "@/lib/geo";
import { positionOf, resumeIfGranted, startWatching, useLocation } from "@/lib/location";
import { preparePhoto, uploadSessionPhoto, type PreparedPhoto } from "@/lib/photos-client";
import { REVIEW_MAX, type PlayerRef, type SessionInput } from "@/lib/validation";

export type LogSpot = { id: string; slug: string; name: string; buurt: string | null; lat: number; lng: number };

type DraftPlayer =
  | { key: string; kind: "existing"; playerId: string }
  | { key: string; kind: "new"; displayName: string; linkUsername: string | null; linkedFirstName?: string };

type DraftGame = { scoreA: number; scoreB: number };

type Draft = {
  step: number;
  spotId: string | null;
  playedAt: string; // datetime-local value
  players: DraftPlayer[];
  teams: Record<string, "a" | "b">;
  games: DraftGame[];
  comment: string;
  visibility: "public" | "private";
  /** The pitch review being written; null until the player touches it (drafts from before have none). */
  review?: DraftReview | null;
};

type DraftReview = { rating: number; comment: string };

export type LogFlowProps = {
  spots: LogSpot[];
  roster: RosterPlayer[];
  settings: { maxPhotos: number; maxPhotoMB: number; defaultVisibility: "public" | "private"; targetScore: number };
  initialSpotSlug?: string | null;
  /** The player's own reviews by pitch id, so "How was the pitch?" starts from them. */
  myReviews: Record<string, MyReview>;
  /** The `reviews-enabled` flag: without it the rating card stays hidden. */
  reviewsEnabled: boolean;
  /** When editing an existing session. */
  editing?: {
    sessionId: string;
    spotId: string;
    playedAt: string;
    visibility: "public" | "private";
    comment: string | null;
    teams: Record<string, "a" | "b">;
    games: DraftGame[];
  };
};

const DRAFT_KEY = "plekje:draft:new";
/** Set when the player leaves to add a missing pitch, so the draft comes back with that pitch. */
const ADDING_PITCH_KEY = "plekje:draft:adding-pitch";
const STEPS = [copy.log.steps.where, copy.log.steps.who, copy.log.steps.score, copy.log.steps.notes];

function localNow() {
  const d = new Date();
  d.setSeconds(0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
function toLocalInput(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const uid = () => `n_${Math.random().toString(36).slice(2, 10)}`;

export function LogFlow({ spots, roster, settings, initialSpotSlug, myReviews, reviewsEnabled, editing }: LogFlowProps) {
  const router = useRouter();
  const self = roster.find((p) => p.isSelf);
  const initial: Draft = useMemo(() => {
    if (editing) {
      return {
        step: 0,
        spotId: editing.spotId,
        playedAt: toLocalInput(editing.playedAt),
        players: Object.keys(editing.teams).map((id) => ({ key: id, kind: "existing" as const, playerId: id })),
        teams: editing.teams,
        games: editing.games,
        comment: editing.comment ?? "",
        visibility: editing.visibility,
        review: null,
      };
    }
    const preset = spots.find((s) => s.slug === initialSpotSlug);
    return {
      step: preset ? 1 : 0,
      spotId: preset?.id ?? null,
      playedAt: localNow(),
      players: self ? [{ key: self.id, kind: "existing", playerId: self.id }] : [],
      teams: self ? { [self.id]: "a" } : {},
      games: [{ scoreA: 0, scoreB: 0 }],
      comment: "",
      visibility: settings.defaultVisibility,
      review: null,
    };
  }, [editing, spots, initialSpotSlug, self, settings.defaultVisibility]);

  const [draft, setDraft] = useState<Draft>(initial);
  const [restored, setRestored] = useState(false);
  const [photos, setPhotos] = useState<PreparedPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [progress, setProgress] = useState<string | null>(null);

  // Restore an unsaved draft (new sessions only).
  useEffect(() => {
    if (editing) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const { savedAt, ...saved } = JSON.parse(raw) as Draft & { savedAt: number };
      if (Date.now() - savedAt > 1000 * 60 * 60 * 12) return localStorage.removeItem(DRAFT_KEY);
      if (JSON.stringify(saved) === JSON.stringify(initial)) return;
      const preset = spots.find((s) => s.slug === initialSpotSlug);
      const backFromAdding = sessionStorage.getItem(ADDING_PITCH_KEY) === "1";
      sessionStorage.removeItem(ADDING_PITCH_KEY);
      // A different pitch was chosen on purpose, so the draft stays put, unless the player is coming
      // back from adding a missing pitch: then the draft returns with the new pitch picked.
      if (preset && saved.spotId && saved.spotId !== preset.id && !backFromAdding) return;
      const takePreset = preset && (backFromAdding || !saved.spotId);
      // One-time restore from localStorage after hydration (the server can't know it). A rating
      // belongs to one pitch, so switching to the preset pitch starts the rating over.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraft(
        takePreset
          ? { ...saved, spotId: preset.id, step: Math.max(saved.step, 1), review: saved.spotId === preset.id ? saved.review : null }
          : saved,
      );
      setRestored(true);
    } catch {}
    // Runs once on mount; `initial` is stable for the page's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save only real changes, so opening the page never counts as a draft.
  useEffect(() => {
    if (editing) return;
    if (JSON.stringify(draft) === JSON.stringify(initial)) return;
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
  }, [draft, editing, initial]);

  // A rating belongs to one pitch: picking another pitch starts the rating over.
  const update = (patch: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...patch, ...(patch.spotId !== undefined && patch.spotId !== d.spotId ? { review: null } : {}) }));
  // Where the back chevron leads from the first step. Not router.back(): after signing in, the
  // previous history entry is the sign-in hand-off, which bounces straight back here, and a
  // page opened in a new tab has no history at all.
  const exitHref = editing ? `/sessions/${editing.sessionId}` : initialSpotSlug ? `/spots/${initialSpotSlug}` : "/";
  const go = (step: number) => {
    setError(null);
    update({ step });
    window.scrollTo({ top: 0 });
  };

  const nameOf = (p: DraftPlayer) => {
    if (p.kind === "new") return p.displayName;
    const r = roster.find((x) => x.id === p.playerId);
    if (!r) return "?";
    return r.isSelf ? copy.log.me : r.displayName;
  };
  const teamA = draft.players.filter((p) => draft.teams[p.key] === "a");
  const teamB = draft.players.filter((p) => draft.teams[p.key] === "b");

  const canNext = [
    Boolean(draft.spotId),
    teamA.length >= 1 && teamB.length >= 1 && teamA.length <= 3 && teamB.length <= 3,
    draft.games.length > 0 && draft.games.every((g) => g.scoreA !== g.scoreB || g.scoreA > 0),
    true,
  ][draft.step];

  const submit = () =>
    startSaving(async () => {
      setError(null);
      const players: PlayerRef[] = draft.players.map((p) =>
        p.kind === "existing"
          ? { kind: "existing", playerId: p.playerId }
          : { kind: "new", tempId: p.key, displayName: p.displayName, linkUsername: p.linkUsername },
      );
      // Send the review only when it was changed, so saving a game doesn't touch an untouched review.
      const existingReview = draft.spotId ? myReviews[draft.spotId] : undefined;
      const r = draft.review;
      const reviewChanged =
        reviewsEnabled &&
        r != null &&
        r.rating > 0 &&
        (r.rating !== existingReview?.rating || r.comment.trim() !== (existingReview?.comment ?? ""));
      const payload: SessionInput = {
        review: reviewChanged ? { rating: r.rating, comment: r.comment.trim() || null } : null,
        spotId: draft.spotId!,
        playedAt: new Date(draft.playedAt),
        visibility: draft.visibility,
        comment: draft.comment || null,
        players,
        games: draft.games.map((g) => ({
          teamA: teamA.map((p) => p.key),
          teamB: teamB.map((p) => p.key),
          scoreA: g.scoreA,
          scoreB: g.scoreB,
          targetScore: settings.targetScore,
        })),
      };
      setProgress(copy.log.saving);
      const res = await saveSession(payload, editing?.sessionId);
      if (!res.ok) {
        setProgress(null);
        setError(res.error);
        return;
      }
      if (photos.length) {
        const uploaded = [];
        for (const [i, p] of photos.entries()) {
          setProgress(`Uploading photo ${i + 1} of ${photos.length}…`);
          try {
            uploaded.push(await uploadSessionPhoto(res.id, p));
          } catch (e) {
            setError(`A photo didn't upload: ${(e as Error).message}`);
          }
        }
        if (uploaded.length) await attachPhotos(res.id, uploaded);
      }
      localStorage.removeItem(DRAFT_KEY);
      router.push(`/sessions/${res.id}`);
      router.refresh();
    });

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col px-4 pt-[calc(1rem+env(safe-area-inset-top))] md:px-8 md:pt-8 md:pb-12">
      <header className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => (draft.step > 0 ? go(draft.step - 1) : router.push(exitHref))}
          className="-ml-2 flex size-10 items-center justify-center rounded-full hover:bg-paper-2"
          aria-label={textOf(copy.log.back)}
        >
          <ChevronLeft className="size-6" />
        </button>
        <h1 className="text-2xl font-semibold">
          <Fr term={editing ? copy.log.editTitle : copy.log.title} />
        </h1>
      </header>

      <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Steps">
        {STEPS.map((label, i) => (
          <li key={i}>
            <button
              type="button"
              disabled={i > draft.step && !editing}
              onClick={() => go(i)}
              className="w-full text-left disabled:cursor-default"
              aria-current={i === draft.step ? "step" : undefined}
            >
              <span className={cn("block h-1 rounded-full", i <= draft.step ? "bg-terra" : "bg-line")} />
              <span className={cn("mt-1.5 block text-xs", i === draft.step ? "font-medium text-ink" : "text-ink-3")}>
                <Fr term={label} />
              </span>
            </button>
          </li>
        ))}
      </ol>

      {restored && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-gracht-soft px-4 py-2.5 text-sm text-gracht">
          <span>{copy.log.draftRestored}</span>
          <button
            type="button"
            className="font-medium underline underline-offset-2"
            onClick={() => {
              localStorage.removeItem(DRAFT_KEY);
              setDraft(initial);
              setRestored(false);
            }}
          >
            {copy.log.discardDraft}
          </button>
        </div>
      )}

      <div className="mt-6 flex-1">
        {draft.step === 0 && (
          <StepWhere spots={spots} draft={draft} update={update} editing={Boolean(editing)} pendingPhotos={photos.length} />
        )}
        {draft.step === 1 && (
          <StepWho roster={roster} draft={draft} update={update} nameOf={nameOf} />
        )}
        {draft.step === 2 && (
          <StepScore draft={draft} update={update} teamA={teamA.map(nameOf)} teamB={teamB.map(nameOf)} target={settings.targetScore} />
        )}
        {draft.step === 3 && (
          <StepNotes
            draft={draft}
            update={update}
            photos={photos}
            setPhotos={setPhotos}
            maxPhotos={settings.maxPhotos}
            canAddPhotos={!editing}
            spotName={spots.find((s) => s.id === draft.spotId)?.name ?? null}
            existingReview={reviewsEnabled && draft.spotId ? (myReviews[draft.spotId] ?? null) : undefined}
          />
        )}
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-terra-soft px-4 py-3 text-sm text-terra-dark" role="alert">
          {error}
        </p>
      )}

      <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:mt-8 md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto flex max-w-xl gap-2">
          {draft.step < 3 ? (
            <button
              type="button"
              disabled={!canNext}
              onClick={() => go(draft.step + 1)}
              className="h-12 flex-1 rounded-full bg-ink font-semibold text-paper transition-opacity disabled:opacity-35"
            >
              <Fr term={copy.log.next} />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={submit}
              className="h-12 flex-1 rounded-full bg-terra font-semibold text-paper hover:bg-terra-dark disabled:opacity-60"
            >
              {saving ? (progress ?? copy.log.saving) : <Fr term={copy.log.save} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function StepWhere({
  spots,
  draft,
  update,
  editing,
  pendingPhotos,
}: {
  spots: LogSpot[];
  draft: Draft;
  update: (p: Partial<Draft>) => void;
  /** Editing a saved game: adding a pitch would leave the edit, so the link is hidden. */
  editing: boolean;
  /** Photos picked but not uploaded yet; they can't survive the trip to add a pitch. */
  pendingPhotos: number;
}) {
  const location = useLocation();
  const position = positionOf(location);
  const [query, setQuery] = useState("");
  useEffect(() => {
    resumeIfGranted();
  }, []);

  const sorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    return spots
      .filter((s) => !q || s.name.toLowerCase().includes(q) || (s.buurt ?? "").toLowerCase().includes(q))
      .map((s) => ({ s, d: position ? haversine(position, s) : null }))
      .sort((a, b) => (a.d != null && b.d != null ? a.d - b.d : a.s.name.localeCompare(b.s.name, "nl")));
  }, [spots, query, position]);

  // Suggest the nearest pitch when the user is standing on one.
  const nearest = position && sorted[0]?.d != null && sorted[0].d < 400 ? sorted[0].s : null;
  useEffect(() => {
    if (nearest && !draft.spotId) update({ spotId: nearest.id });
  }, [nearest, draft.spotId, update]);

  const chosen = spots.find((s) => s.id === draft.spotId);

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h2 className="text-lg font-semibold">{copy.log.pickSpot}</h2>
        {chosen && (
          <p className="mt-1 text-sm text-ink-2">
            <span className="font-medium text-ink">{chosen.name}</span>
            {nearest?.id === chosen.id && <span className="ml-2 rounded-full bg-gracht-soft px-2 py-0.5 text-xs text-gracht">{copy.log.nearest}</span>}
          </p>
        )}
        <div className="mt-3 flex gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.log.searchSpots}
            className="h-11 flex-1 rounded-xl border border-line bg-card px-4 text-[16px] placeholder:text-ink-3 focus:border-ink/40 focus:outline-none"
          />
          {!position && (
            <button type="button" onClick={startWatching} className="h-11 rounded-xl border border-line bg-card px-3 text-sm text-ink-2">
              {copy.map.nearMe}
            </button>
          )}
        </div>
        <ul className="mt-3 max-h-[42vh] overflow-y-auto rounded-2xl border border-line bg-card" role="listbox" aria-label={copy.log.pickSpot}>
          {sorted.map(({ s, d }) => (
            <li key={s.id}>
              <button
                type="button"
                role="option"
                aria-selected={draft.spotId === s.id}
                onClick={() => update({ spotId: s.id })}
                className={cn(
                  "flex w-full items-center justify-between gap-3 border-b border-line/70 px-4 py-3 text-left last:border-0",
                  draft.spotId === s.id ? "bg-terra-soft/60" : "hover:bg-paper",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{s.name}</span>
                  <span className="block truncate text-sm text-ink-3">{s.buurt}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-sm text-ink-3">
                  {d != null && formatDistance(d)}
                  <span className={cn("size-4 rounded-full border-2", draft.spotId === s.id ? "border-terra bg-terra" : "border-ink/20")} />
                </span>
              </button>
            </li>
          ))}
        </ul>
        {!editing && (
          <p className="mt-2 text-sm text-ink-3">
            {copy.addSpot.notListed}{" "}
            <Link
              href="/terrain/nouveau?then=partie"
              onClick={() => sessionStorage.setItem(ADDING_PITCH_KEY, "1")}
              className="ml-1 inline-flex h-8 items-center gap-1 rounded-full border border-ink/15 bg-card pr-3 pl-2 align-middle font-medium text-ink-2 hover:border-ink/30 hover:text-ink"
            >
              <PlusIcon className="size-3.5 text-terra" />
              {copy.addSpot.addIt}
            </Link>
            {pendingPhotos > 0 && <span className="block text-xs">{copy.addSpot.photosStayBehind}</span>}
          </p>
        )}
      </section>
      <label className="block">
        <span className="text-lg font-semibold">{copy.log.when}</span>
        <input
          type="datetime-local"
          value={draft.playedAt}
          max={localNow()}
          onChange={(e) => update({ playedAt: e.target.value })}
          className="mt-2 h-12 w-full rounded-xl border border-line bg-card px-4 text-[16px] focus:border-ink/40 focus:outline-none"
        />
      </label>
    </div>
  );
}

function StepWho({
  roster,
  draft,
  update,
  nameOf,
}: {
  roster: RosterPlayer[];
  draft: Draft;
  update: (p: Partial<Draft>) => void;
  nameOf: (p: DraftPlayer) => string;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [linkState, setLinkState] = useState<{ status: "idle" | "checking" | "ok" | "missing"; firstName?: string }>({ status: "idle" });
  const selected = new Set(draft.players.map((p) => p.key));

  const add = (p: DraftPlayer) => {
    if (selected.has(p.key)) return;
    const a = draft.players.filter((x) => draft.teams[x.key] === "a").length;
    const b = draft.players.filter((x) => draft.teams[x.key] === "b").length;
    update({ players: [...draft.players, p], teams: { ...draft.teams, [p.key]: a <= b ? "a" : "b" } });
  };
  const remove = (key: string) => {
    const teams = { ...draft.teams };
    delete teams[key];
    update({ players: draft.players.filter((p) => p.key !== key), teams });
  };
  const setTeam = (key: string, team: "a" | "b") => update({ teams: { ...draft.teams, [key]: team } });

  const checkUsername = async () => {
    if (!username.trim()) return setLinkState({ status: "idle" });
    setLinkState({ status: "checking" });
    const found = await lookupUsername(username);
    setLinkState(found ? { status: "ok", firstName: found.firstName } : { status: "missing" });
    if (found && !name.trim()) setName(found.firstName);
  };

  // The server saves one roster player per name, so a second player with a name already in the game
  // would merge into the first. Names in the game, lower-cased:
  const namesIn = new Set(
    draft.players.map((p) => (p.kind === "new" ? p.displayName : (roster.find((r) => r.id === p.playerId)?.displayName ?? "")).toLowerCase()),
  );

  const confirmNew = () => {
    const displayName = name.trim();
    if (!displayName) return;
    if (namesIn.has(displayName.toLowerCase())) return setNameError(copy.log.alreadyIn(displayName));
    const existing = roster.find((r) => r.displayName.toLowerCase() === displayName.toLowerCase());
    if (existing && !username) add({ key: existing.id, kind: "existing", playerId: existing.id });
    else
      add({
        key: uid(),
        kind: "new",
        displayName,
        linkUsername: linkState.status === "ok" ? username.trim().replace(/^@/, "").toLowerCase() : null,
        linkedFirstName: linkState.firstName,
      });
    setName("");
    setUsername("");
    setLinkState({ status: "idle" });
    setAdding(false);
  };

  // A roster player whose name is already in the game (say, typed again with an @username) can't be picked twice.
  const available = roster.filter((r) => !selected.has(r.id) && !namesIn.has(r.displayName.toLowerCase()));

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="text-lg font-semibold">
          <Fr term={copy.log.steps.who} />
        </h2>
        <p className="mt-1 text-sm text-ink-2">Tap names to add them, then put each player in a team.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {available.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => add({ key: r.id, kind: "existing", playerId: r.id })}
              className="flex h-10 items-center gap-1.5 rounded-full border border-line bg-card px-4 text-sm hover:border-ink/30"
            >
              {r.isSelf ? copy.log.me : r.displayName}
              {r.linkedUsername && !r.isSelf && <span className="text-xs text-ink-3">@{r.linkedUsername}</span>}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="h-10 rounded-full border border-dashed border-ink/30 px-4 text-sm font-medium text-ink-2 hover:border-ink/50"
          >
            {copy.log.addName}
          </button>
        </div>

        {adding && (
          <div className="mt-3 rounded-2xl border border-line bg-card p-4">
            <label className="block">
              <span className="text-sm font-medium">{copy.log.addPlayerPlaceholder}</span>
              <input
                autoFocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), confirmNew())}
                maxLength={40}
                aria-invalid={nameError ? true : undefined}
                aria-describedby={nameError ? "new-player-error" : undefined}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3 text-[16px] focus:border-ink/40 focus:outline-none"
              />
            </label>
            {nameError && (
              <p id="new-player-error" role="alert" className="mt-1 text-sm text-terra">
                {nameError}
              </p>
            )}
            <label className="mt-3 block">
              <span className="text-sm font-medium">{copy.log.linkUser}</span>
              <span className="mt-1 flex h-11 items-center rounded-xl border border-line bg-paper focus-within:border-ink/40">
                <span className="pl-3 text-ink-3">@</span>
                <input
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_@]/g, ""));
                    setLinkState({ status: "idle" });
                  }}
                  onBlur={checkUsername}
                  autoCapitalize="none"
                  autoCorrect="off"
                  className="h-full flex-1 bg-transparent pr-3 pl-1 text-[16px] focus:outline-none"
                />
                {linkState.status === "ok" && <span className="pr-3 text-sm text-gracht">✓ {linkState.firstName}</span>}
                {linkState.status === "missing" && <span className="pr-3 text-sm text-terra">Not found</span>}
              </span>
              <span className="mt-1 block text-xs text-ink-3">{copy.log.linkUserHelp}</span>
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAdding(false);
                  setNameError(null);
                }}
                className="h-10 rounded-full px-4 text-sm text-ink-2"
              >
                <Fr term={copy.log.back} />
              </button>
              <button
                type="button"
                onClick={confirmNew}
                disabled={!name.trim() || linkState.status === "checking" || linkState.status === "missing"}
                className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-paper disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3">
        {(["a", "b"] as const).map((team) => (
          <div key={team} className={cn("rounded-2xl border p-3", team === "a" ? "border-ink/15 bg-card" : "border-terra/25 bg-terra-soft/30")}>
            <h3 className="text-sm font-semibold">
              <Fr term={team === "a" ? copy.log.teamA : copy.log.teamB} />
            </h3>
            <ul className="mt-2 flex min-h-12 flex-col gap-1.5">
              {draft.players
                .filter((p) => draft.teams[p.key] === team)
                .map((p) => (
                  <li key={p.key} className="flex items-center gap-1 rounded-xl bg-paper px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => setTeam(p.key, team === "a" ? "b" : "a")}
                      className="min-w-0 flex-1 truncate text-left text-sm"
                      title="Move to the other team"
                    >
                      {nameOf(p)}
                      {p.kind === "new" && p.linkUsername && <span className="ml-1 text-xs text-gracht">@{p.linkUsername}</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTeam(p.key, team === "a" ? "b" : "a")}
                      className="rounded-full px-1.5 text-xs text-ink-3 hover:text-ink"
                      aria-label={`Move ${nameOf(p)} to ${textOf(team === "a" ? copy.log.teamB : copy.log.teamA)}`}
                    >
                      {team === "a" ? "→" : "←"}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(p.key)}
                      className="rounded-full p-1 text-ink-3 hover:text-terra"
                      aria-label={`Remove ${nameOf(p)}`}
                    >
                      <CloseIcon className="size-3.5" />
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </section>
      <p className="text-center text-xs text-ink-3">
        1–3 players a side: <Fr term={copy.formats["tete-a-tete"]} lower />, <Fr term={copy.formats.doublette} lower /> or{" "}
        <Fr term={copy.formats.triplette} lower />.
      </p>
    </div>
  );
}

function Stepper({ value, onChange, label, max }: { value: number; onChange: (n: number) => void; label: string; max: number }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <span className="max-w-full truncate text-center text-sm text-ink-2">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          className="flex size-11 items-center justify-center rounded-full border border-line bg-card text-xl"
          aria-label={`${label}: minus one`}
        >
          −
        </button>
        <output className="numerals w-14 text-center text-5xl font-semibold" aria-live="polite">
          {value}
        </output>
        <button
          type="button"
          onClick={() => onChange(Math.min(99, value + 1))}
          className="flex size-11 items-center justify-center rounded-full border border-line bg-card text-xl"
          aria-label={`${label}: plus one`}
        >
          +
        </button>
      </div>
      <button
        type="button"
        onClick={() => onChange(max)}
        className={cn("rounded-full px-3 py-1 text-xs font-medium", value === max ? "bg-gracht text-paper" : "bg-paper-2 text-ink-2")}
      >
        {max}
      </button>
    </div>
  );
}

function StepScore({
  draft,
  update,
  teamA,
  teamB,
  target,
}: {
  draft: Draft;
  update: (p: Partial<Draft>) => void;
  teamA: string[];
  teamB: string[];
  target: number;
}) {
  const setGame = (i: number, patch: Partial<DraftGame>) =>
    update({ games: draft.games.map((g, j) => (j === i ? { ...g, ...patch } : g)) });
  return (
    <div className="flex flex-col gap-4">
      {draft.games.map((g, i) => (
        <section key={i} className="rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">
              <Fr term={copy.log.game(i + 1)} />
            </h2>
            {draft.games.length > 1 && (
              <button
                type="button"
                onClick={() => update({ games: draft.games.filter((_, j) => j !== i) })}
                className="text-sm text-ink-3 hover:text-terra"
              >
                {copy.log.removeGame}
              </button>
            )}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stepper value={g.scoreA} onChange={(n) => setGame(i, { scoreA: n })} label={teamA.join(", ")} max={target} />
            <Stepper value={g.scoreB} onChange={(n) => setGame(i, { scoreB: n })} label={teamB.join(", ")} max={target} />
          </div>
          {Math.min(g.scoreA, g.scoreB) === 0 && Math.max(g.scoreA, g.scoreB) >= target && (
            <p className="mt-3 text-center font-display text-terra italic">
              <Fr term={copy.session.fanny} />
            </p>
          )}
        </section>
      ))}
      <button
        type="button"
        onClick={() => update({ games: [...draft.games, { scoreA: 0, scoreB: 0 }] })}
        className="h-12 rounded-full border border-dashed border-ink/30 font-medium text-ink-2 hover:border-ink/50"
      >
        <Fr term={copy.log.addGame} />
      </button>
    </div>
  );
}

function StepNotes({
  draft,
  update,
  photos,
  setPhotos,
  maxPhotos,
  canAddPhotos,
  spotName,
  existingReview,
}: {
  draft: Draft;
  update: (p: Partial<Draft>) => void;
  photos: PreparedPhoto[];
  setPhotos: (p: PreparedPhoto[]) => void;
  maxPhotos: number;
  canAddPhotos: boolean;
  spotName: string | null;
  /** The player's review of this pitch: null when there is none, undefined when reviews are off. */
  existingReview: MyReview | null | undefined;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true);
    const room = maxPhotos - photos.length;
    const prepared: PreparedPhoto[] = [];
    for (const f of Array.from(files).slice(0, room)) {
      try {
        prepared.push(await preparePhoto(f));
      } catch {}
    }
    setPhotos([...photos, ...prepared]);
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <label className="block">
        <span className="text-lg font-semibold">{copy.log.comment}</span>
        <textarea
          value={draft.comment}
          onChange={(e) => update({ comment: e.target.value })}
          rows={4}
          maxLength={1500}
          placeholder={copy.log.commentPlaceholder}
          className="mt-2 block w-full resize-none rounded-xl border border-line bg-card px-4 py-3 text-[16px] placeholder:text-ink-3 focus:border-ink/40 focus:outline-none"
        />
      </label>

      {canAddPhotos && (
        <section>
          <h2 className="text-lg font-semibold">{copy.log.photos}</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {photos.map((p, i) => (
              <div key={p.previewUrl} className="relative aspect-square overflow-hidden rounded-xl bg-paper-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.previewUrl} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
                  className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-ink/70 text-paper"
                  aria-label="Remove photo"
                >
                  <CloseIcon className="size-4" />
                </button>
              </div>
            ))}
            {photos.length < maxPhotos && (
              <button
                type="button"
                onClick={() => input.current?.click()}
                disabled={busy}
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-ink/25 text-sm text-ink-2 hover:border-ink/45"
              >
                <CameraIcon className="size-6" />
                {busy ? "…" : copy.log.addPhotos}
              </button>
            )}
          </div>
          <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          <p className="mt-1.5 text-xs text-ink-3">Up to {maxPhotos}. Photos are shrunk before upload.</p>
        </section>
      )}

      {existingReview !== undefined && spotName && (
        <RatePitch
          spotName={spotName}
          existing={existingReview}
          review={draft.review ?? null}
          onChange={(review) => update({ review })}
        />
      )}

      <fieldset>
        <legend className="text-lg font-semibold">{copy.log.visibility}</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["public", "private"] as const).map((v) => (
            <label
              key={v}
              className={cn(
                "flex cursor-pointer flex-col rounded-2xl border p-3",
                draft.visibility === v ? "border-ink bg-card" : "border-line bg-paper",
              )}
            >
              <input
                type="radio"
                name="visibility"
                value={v}
                checked={draft.visibility === v}
                onChange={() => update({ visibility: v })}
                className="sr-only"
              />
              <span className="flex items-center gap-1.5 font-medium">
                {v === "private" && <LockIcon className="size-4" />}
                <Fr term={v === "public" ? copy.log.public : copy.log.private} />
              </span>
              <span className="mt-0.5 text-xs text-ink-3">{v === "public" ? copy.log.publicHelp : copy.log.privateHelp}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

/** "How was the pitch?": an optional review, saved with the game. Starts from the player's own review. */
function RatePitch({
  spotName,
  existing,
  review,
  onChange,
}: {
  spotName: string;
  existing: MyReview | null;
  review: DraftReview | null;
  /** null puts the card back as it started: nothing is sent, and an existing review stays as it is. */
  onChange: (r: DraftReview | null) => void;
}) {
  const shown = review ?? { rating: existing?.rating ?? 0, comment: existing?.comment ?? "" };
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">{copy.log.rateTitle}</h2>
        {review && (
          <button type="button" onClick={() => onChange(null)} className="shrink-0 text-sm font-medium text-ink-2 underline underline-offset-4">
            {existing ? copy.log.rateKeep : copy.log.rateSkip}
          </button>
        )}
      </div>
      <p className="mt-0.5 text-xs text-ink-3">{existing ? copy.log.rateYours(spotName) : copy.log.rateHelp(spotName)}</p>
      <BoulePicker value={shown.rating} onChange={(rating) => onChange({ ...shown, rating })} />
      {shown.rating > 0 && (
        <label className="mt-2 block">
          <span className="sr-only">{copy.log.rateComment}</span>
          <textarea
            value={shown.comment}
            onChange={(e) => onChange({ ...shown, comment: e.target.value })}
            rows={2}
            maxLength={REVIEW_MAX}
            placeholder={copy.reviews.placeholder}
            className="block w-full resize-none rounded-xl border border-line bg-card px-4 py-3 text-[16px] placeholder:text-ink-3 focus:border-ink/40 focus:outline-none"
          />
        </label>
      )}
    </section>
  );
}
