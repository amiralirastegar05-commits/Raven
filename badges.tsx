/* ------------------------------------------------------------------ */
/* the "game creator" badge                                             */
/* ------------------------------------------------------------------ */
/**
 * Which names carry the creator badge is decided on the server (the
 * `is_creator` column); the list is tiny and cached for the session, so the
 * leaderboard, the friend list, chat and the profile all agree without
 * touching each row's payload.
 */
import { useSyncExternalStore } from "react";
import { fetchCreators } from "./cloud";
import { useLang } from "./i18n";
import { Icon } from "./icons";

let names = new Set<string>();
let rev = 0;
let started = false;
const subs = new Set<() => void>();

const emit = () => {
  rev++;
  for (const cb of subs) cb();
};

function ensure() {
  if (started) return;
  started = true;
  void fetchCreators()
    .then((list) => {
      if (!list.length) return;
      names = new Set(list.map((n) => n.trim().toLowerCase()));
      emit();
    })
    .catch(() => {
      // a failed lookup retries on the next screen instead of dying forever
      started = false;
    });
}

function subscribe(cb: () => void) {
  subs.add(cb);
  ensure();
  return () => {
    subs.delete(cb);
  };
}

const snapshot = () => rev;

/** true when that player name is flagged as a creator in the database */
export function isCreator(name?: string | null): boolean {
  if (!name) return false;
  return names.has(name.trim().toLowerCase());
}

export function useIsCreator(name?: string | null): boolean {
  // subscribing is what kicks the lookup off, so rendering stays side-effect free
  useSyncExternalStore(subscribe, snapshot, snapshot);
  if (!name) return false;
  return names.has(name.trim().toLowerCase());
}

/** lowercase set of creator names — safe to call once per screen and use in maps */
export function useCreatorSet(): Set<string> {
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return names;
}

/** gold chip that sits next to a creator's name */
export function CreatorBadge({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const lang = useLang();
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-[3px] rounded-full align-middle ${className}`}
      style={{
        background: "linear-gradient(180deg,#ffe9a3,#f5b301)",
        border: "1px solid rgba(120,70,0,.85)",
        boxShadow: "0 1px 0 rgba(255,255,255,.7) inset, 0 1px 3px rgba(0,0,0,.5)",
        color: "#3a1d00",
        paddingInline: compact ? 2 : 4,
        paddingBlock: 0,
        lineHeight: 1.25,
      }}
      title={lang === "fa" ? "سازنده‌ی بازی" : "Game creator"}
    >
      <Icon name="crown" size={compact ? 8 : 9} fill color="#3a1d00" />
      {!compact && (
        <span className="text-[8px] font-black uppercase tracking-wide">{lang === "fa" ? "سازنده" : "CREATOR"}</span>
      )}
    </span>
  );
}
