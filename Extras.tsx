import { useEffect, useMemo, useRef, useState } from "react";
import { Btn, Coin, IconGear, ScreenFrame } from "./common";
import { Icon } from "./icons";
import { sfx } from "./audio";
import { useLang, useT } from "./i18n";
import { addGems, useSave } from "./storage";
import {
  MISSION_ALL_GEMS, WHEEL, achList, claimAchievement, claimMission, missionList, spinWheel, streakInfo, claimStreak, wheelReady, todayKey, streakGems,
} from "./progress";
import {
  addFriend, authUser, chatInbox, chatList, chatSend, claimGrants, cloudMe, cloudKnown, friendList, removeFriend, signIn, signOut, signUp,
  type ChatMsg,
  type FriendRow, type MeInfo,
} from "./cloud";
import { syncNow } from "./sync";
import { CreatorBadge, useCreatorSet } from "./badges";

/* ------------------------------------------------------------------ */
/* shared bits                                                          */
/* ------------------------------------------------------------------ */
function RewardChips({ coins, gems, xp }: { coins?: number; gems?: number; xp?: number }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      {!!coins && (
        <span className="flex items-center gap-0.5 rounded-md bg-black/45 px-1 py-px text-[10px] font-black text-[#ffd98a]">
          <Coin size={11} /> {coins}
        </span>
      )}
      {!!gems && (
        <span className="flex items-center gap-0.5 rounded-md bg-black/45 px-1 py-px text-[10px] font-black text-[#d8c4ff]">
          <Icon name="gem" size={11} color="#c4b5fd" /> {gems}
        </span>
      )}
      {!!xp && (
        <span className="flex items-center gap-0.5 rounded-md bg-black/45 px-1 py-px text-[10px] font-black text-[#a5f3fc]">
          <Icon name="star" size={11} color="#7dd3fc" /> {xp}
        </span>
      )}
    </span>
  );
}

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <span className="relative block h-1.5 w-full overflow-hidden rounded-full bg-black/50">
      <span className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`, background: `linear-gradient(90deg,${color},#ffffffcc)` }} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* missions + achievements                                              */
/* ------------------------------------------------------------------ */
export function MissionsScreen({ back }: { back: () => void }) {
  const t = useT();
  const fa = useLang() === "fa";
  const save = useSave();
  const [tab, setTab] = useState<"daily" | "ach">("daily");
  const missions = missionList();
  const achs = achList();
  const doneCount = missions.filter((m) => m.done).length;
  const [streak, setStreak] = useState(() => streakInfo());
  const [streakMsg, setStreakMsg] = useState("");

  return (
    <ScreenFrame title={t("mis.title")} onBack={back}>
      <div className="flex h-full flex-col gap-1.5">
        <div className="flex shrink-0 items-center gap-1.5">
          {(["daily", "ach"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => { sfx.click(); setTab(k); }}
              className={`glass glass-press flex flex-1 items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-black ${tab === k ? "text-white" : "text-white/55"}`}
              style={{ borderColor: tab === k ? "#38bdf8" : "rgba(255,255,255,.15)", background: tab === k ? "rgba(56,189,248,.22)" : undefined, touchAction: "manipulation" }}
            >
              <Icon name={k === "daily" ? "calendar" : "trophy"} size={13} color={tab === k ? "#7dd3fc" : "rgba(255,255,255,.5)"} />
              {k === "daily" ? t("mis.daily") : t("mis.ach")}
            </button>
          ))}
          <span className="glass flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-black text-[#ffd98a]">
            <Coin size={12} /> {save.coins.toLocaleString()}
          </span>
          <span className="glass flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-black text-[#d8c4ff]">
            <Icon name="gem" size={12} color="#c4b5fd" /> {save.gems.toLocaleString()}
          </span>
        </div>

        <div
          className="glass flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-black text-white"
          style={{ borderColor: "#fbbf2488", background: "linear-gradient(90deg, rgba(251,191,36,.18), rgba(251,191,36,.04))" }}
        >
          <Icon name="flame" size={14} color="#fdba74" />
          <span className="shrink-0">{fa ? `زنجیره ${streak.n} روز` : `${streak.n} day streak`}</span>
          <span className="flex flex-1 items-center gap-[3px]">
            {Array.from({ length: 7 }).map((_, i) => (
              <span
                key={i}
                className="h-1.5 flex-1 rounded-full"
                style={{ background: i < streak.n ? "#fbbf24" : "rgba(255,255,255,.14)" }}
              />
            ))}
          </span>
          <span className="shrink-0 text-[10px] text-[#c4b5fd]">+{streakGems(streak.next)}</span>
          <button
            type="button"
            disabled={!streak.ready}
            onClick={() => {
              const got = claimStreak();
              if (!got) return;
              addGems(got.gems);
              sfx.buy();
              setStreak(streakInfo());
              setStreakMsg(fa ? `${got.gems} الماس گرفتی` : `+${got.gems} gems`);
              window.setTimeout(() => setStreakMsg(""), 2400);
            }}
            className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-black"
            style={{
              touchAction: "manipulation",
              background: streak.ready ? "rgba(74,222,128,.28)" : "rgba(255,255,255,.08)",
              color: streak.ready ? "#bbf7d0" : "rgba(255,255,255,.45)",
            }}
          >
            {streak.ready ? (fa ? "دریافت" : "claim") : fa ? "گرفته شد" : "claimed"}
          </button>
          {streakMsg && <span className="shrink-0 text-[10px] font-black text-[#86efac]">{streakMsg}</span>}
        </div>

        {tab === "daily" && (
          <div className="glass-dark flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[10px] font-bold text-white/70">
            <Icon name="gem" size={12} color="#c4b5fd" className="gem-pulse" />
            {t("mis.allGems", { n: MISSION_ALL_GEMS })}
            <span className="flex-1" />
            <span className="text-white/45">{t("home.missionsDone", { a: doneCount, b: missions.length })}</span>
          </div>
        )}

        <div className="scroll-y min-h-0 flex-1 pe-0.5">
          <div className="flex flex-col gap-1">
            {tab === "daily" &&
              missions.map((m) => {
                const key = `mis.${m.id}` as const;
                return (
                  <div key={m.id} className="glass flex items-center gap-2 rounded-xl px-2 py-1.5" style={{ borderColor: m.claimed ? "rgba(52,211,153,.5)" : "rgba(255,255,255,.16)" }}>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: `${m.done ? "#34d399" : "#38bdf8"}2e` }}>
                      <Icon name={m.icon} size={15} color={m.done ? "#6ee7b7" : "#7dd3fc"} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1">
                        <span className="truncate text-[11px] font-extrabold text-white">{t(key as never, { n: m.target })}</span>
                        <span className="shrink-0 text-[9px] font-black text-white/45">{m.progress}/{m.target}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1">
                        <Bar value={m.progress / m.target} color={m.done ? "#34d399" : "#38bdf8"} />
                        <RewardChips coins={m.coins} gems={m.gems} xp={m.xp} />
                      </span>
                    </span>
                    <Btn
                      variant={m.claimed ? "dark" : m.done ? "green" : "gray"}
                      disabled={!m.done || m.claimed}
                      onClick={() => {
                        if (claimMission(m.id)) sfx.win();
                      }}
                      className="shrink-0 px-2 py-0.5 text-[10px]"
                      silent
                    >
                      {m.claimed ? t("mis.claimed") : m.done ? t("mis.claim") : `${m.progress}/${m.target}`}
                    </Btn>
                  </div>
                );
              })}

            {tab === "ach" &&
              achs.map((a) => {
                const label = fa ? a.id : a.id;
                return (
                  <div key={a.id} className="glass flex items-center gap-2 rounded-xl px-2 py-1.5" style={{ borderColor: a.claimed ? "rgba(52,211,153,.5)" : a.done ? "rgba(251,191,36,.55)" : "rgba(255,255,255,.12)" }}>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: `${a.done ? "#fbbf24" : "#64748b"}2e` }}>
                      <Icon name={a.icon} size={15} color={a.done ? "#ffe27a" : "rgba(255,255,255,.45)"} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="truncate text-[11px] font-extrabold text-white">{t(("ach." + label) as never, { n: a.goal })}</span>
                      <span className="mt-0.5 flex items-center gap-1">
                        <Bar value={a.progress} color={a.done ? "#fbbf24" : "#64748b"} />
                        <RewardChips coins={a.coins} gems={a.gems} />
                      </span>
                    </span>
                    <Btn
                      variant={a.claimed ? "dark" : a.done ? "orange" : "gray"}
                      disabled={!a.done || a.claimed}
                      onClick={() => {
                        if (claimAchievement(a.id)) sfx.win();
                      }}
                      className="shrink-0 px-2 py-0.5 text-[10px]"
                      silent
                    >
                      {a.claimed ? t("mis.claimed") : a.done ? t("mis.claim") : t("ach.locked")}
                    </Btn>
                  </div>
                );
              })}
          </div>
        </div>
        {tab === "daily" && <div className="shrink-0 text-center text-[9px] font-bold text-white/35">{t("mis.resetHint")}</div>}
      </div>
    </ScreenFrame>
  );
}

/* ------------------------------------------------------------------ */
/* daily wheel                                                          */
/* ------------------------------------------------------------------ */
export function WheelScreen({ back }: { back: () => void }) {
  const t = useT();
  const fa = useLang() === "fa";
  const [angle, setAngle] = useState(0);
  const [busy, setBusy] = useState(false);
  const [won, setWon] = useState<{ icon: string; amount: number; kind: string } | null>(null);
  const [ready, setReady] = useState(() => wheelReady());
  const slices = WHEEL.length;
  const step = 360 / slices;

  const conic = useMemo(() => {
    const stops: string[] = [];
    WHEEL.forEach((s, i) => {
      stops.push(`${s.color}dd ${i * step}deg ${(i + 1) * step}deg`);
    });
    return `conic-gradient(from ${-step / 2}deg, ${stops.join(",")})`;
  }, [step]);

  const spin = () => {
    if (busy || !ready) return;
    const res = spinWheel();
    if (!res) return;
    setBusy(true);
    setWon(null);
    const targetMod = ((-(res.index * step + step / 2)) % 360 + 360) % 360;
    const currentMod = ((angle % 360) + 360) % 360;
    const delta = 360 * 5 + ((targetMod - currentMod) + 360) % 360;
    setAngle(angle + delta);
    sfx.click();
    window.setTimeout(() => {
      setBusy(false);
      setReady(false);
      setWon({ icon: res.slot.icon, amount: res.amount, kind: res.slot.kind });
      sfx.win();
    }, 3500);
  };

  return (
    <ScreenFrame title={t("wheel.title")} onBack={back}>
      <div className="flex h-full flex-col items-center justify-center gap-2">
        <div className="relative flex items-center justify-center" style={{ width: "min(46vh, 240px)", height: "min(46vh, 240px)" }}>
          <span className="absolute inset-0 rounded-full" style={{ boxShadow: "0 0 0 6px rgba(255,255,255,.16), 0 0 40px rgba(168,85,247,.45)" }} />
          <div
            className="wheel-disc absolute inset-2 rounded-full"
            style={{ background: conic, transform: `rotate(${angle}deg)`, boxShadow: "inset 0 0 30px rgba(0,0,0,.55)" }}
          />
          {WHEEL.map((s, i) => {
            const a = i * step;
            return (
              <div
                key={s.id}
                className="pointer-events-none absolute inset-2 rounded-full"
                style={{ transform: `rotate(${angle + a}deg)` }}
              >
                <div className="absolute left-1/2 top-[5%] flex -translate-x-1/2 flex-col items-center gap-[1px]">
                  <Icon name={s.icon} size={15} color="#08111f" />
                  <span
                    className="font-display text-[clamp(8px,2.4vh,12px)] font-black leading-none text-[#08111f]"
                    style={{ textShadow: "0 1px 0 rgba(255,255,255,.45)" }}
                  >
                    {s.amount}
                  </span>
                </div>
              </div>
            );
          })}
          <button
            type="button"
            onClick={spin}
            disabled={busy || !ready}
            className="glass-press absolute flex h-[26%] w-[26%] items-center justify-center rounded-full border-2 border-white/60 font-display text-white text-outline"
            style={{ background: "radial-gradient(circle at 35% 30%, #ffe9a8, #f59e0b 60%, #b45309)", touchAction: "manipulation", fontSize: "clamp(10px,3vh,15px)" }}
          >
            <Icon name="wheel" size={22} color="#4a2500" />
          </button>
          <span className="absolute -top-1 left-1/2 -translate-x-1/2" style={{ width: 0, height: 0, borderLeft: "8px solid transparent", borderRight: "8px solid transparent", borderTop: "14px solid #fff" }} />
        </div>

        {won ? (
          <div className="glass flex items-center gap-2 rounded-xl px-3 py-1.5 anim-pop">
            <Icon name={won.icon} size={18} color="#ffe27a" />
            <span className="font-display text-[13px] text-white">{t("wheel.won", { n: `${won.amount} ${won.kind === "gems" ? t("menu.gems") : won.kind === "xp" ? "XP" : fa ? "سکه" : "coins"}` })}</span>
          </div>
        ) : (
          <div className="glass-dark rounded-xl px-3 py-1 text-center text-[10px] font-bold text-white/65">{t("wheel.hint")}</div>
        )}

        <Btn variant={ready ? "purple" : "dark"} disabled={busy || !ready} onClick={spin} className="px-6 py-1 text-[14px]">
          {ready ? t("wheel.spin") : t("wheel.again")}
        </Btn>
        <div className="text-[9px] font-bold text-white/30">{todayKey()}</div>
      </div>
    </ScreenFrame>
  );
}

/* ------------------------------------------------------------------ */
/* friends                                                              */
/* ------------------------------------------------------------------ */
export function FriendsScreen({ back }: { back: () => void }) {
  const t = useT();
  const lang = useLang();
  const creators = useCreatorSet();
  const [me, setMe] = useState<MeInfo | null>(null);
  const [rows, setRows] = useState<FriendRow[]>([]);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(true);
  /* the 24-hour chat: one conversation open at a time */
  const [open, setOpen] = useState<FriendRow | null>(null);
  const [thread, setThread] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [inbox, setInbox] = useState<Record<string, { unread: number; last: string }>>({});
  const threadRef = useRef<HTMLDivElement>(null);
  const openRef = useRef<FriendRow | null>(null);
  openRef.current = open;

  const load = async () => {
    setBusy(true);
    const info = await cloudMe();
    setMe(info);
    setRows(info ? await friendList() : []);
    setInbox(info ? await chatInbox() : {});
    setBusy(false);
  };

  useEffect(() => {
    void load();
  }, []);

  /** pull the open conversation and keep it pinned to the newest message */
  const pullThread = async (who: string) => {
    const rows = await chatList(who);
    if (openRef.current?.name !== who) return;
    setThread(rows);
    window.setTimeout(() => {
      const el = threadRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    }, 30);
  };

  const openChat = (r: FriendRow) => {
    sfx.click();
    setOpen(r);
    setThread([]);
    setDraft("");
    void pullThread(r.name);
  };

  const send = async () => {
    const body = draft.trim();
    if (!body || !open || sending) return;
    setSending(true);
    setDraft("");
    const res = await chatSend(open.name, body);
    setSending(false);
    if (!res.ok) {
      setMsg({ text: t("chat.failed"), ok: false });
      setDraft(body);
      return;
    }
    sfx.click();
    await pullThread(open.name);
  };

  // live refresh while a conversation is on screen
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      const who = openRef.current?.name;
      if (who) void pullThread(who);
    }, 6000);
    return () => window.clearInterval(id);
  }, [open]);

  const status = (r: { ok?: boolean; reason?: string }) => {
    if (r.ok) return { text: t("friends.add"), ok: true };
    if (r.reason === "self") return { text: t("friends.self"), ok: false };
    return { text: t("friends.bad"), ok: false };
  };

  const add = async () => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) return;
    setBusy(true);
    const res = await addFriend(clean);
    setMsg(status(res));
    setCode("");
    await load();
    if (res.ok) sfx.win();
  };

  return (
    <ScreenFrame title={t("friends.title")} onBack={back}>
      <div className="flex h-full flex-col gap-1.5">
        {!open && (
          <>
        <div className="glass flex items-center gap-2 rounded-xl px-2 py-1.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#38bdf8]/25">
            <Icon name="link" size={16} color="#7dd3fc" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-extrabold uppercase tracking-widest text-white/45">{t("friends.code")}</div>
            <div className="font-display text-[16px] leading-tight text-white">{me?.code ?? "······"}</div>
          </div>
          <Btn
            variant="blue"
            disabled={!me?.code}
            onClick={() => {
              if (!me?.code) return;
              navigator.clipboard?.writeText(me.code).catch(() => {});
              setMsg({ text: t("friends.copied"), ok: true });
            }}
            className="px-2 py-0.5 text-[10px]"
          >
            {t("friends.copy")}
          </Btn>
        </div>

        <div className="glass-dark flex items-center gap-1 rounded-xl px-1.5 py-1">
          <Icon name="search" size={14} color="rgba(255,255,255,.45)" />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
            placeholder={t("friends.addHint")}
            className="min-w-0 flex-1 bg-transparent text-[12px] font-bold text-white outline-none placeholder:text-white/30"
          />
          <Btn variant="green" disabled={code.trim().length < 4 || busy} onClick={add} className="px-2 py-0.5 text-[10px]">
            {t("friends.add")}
          </Btn>
        </div>
        {msg && <div className={`text-[10px] font-bold ${msg.ok ? "text-[#86efac]" : "text-[#fca5a5]"}`} style={{ paddingInlineStart: 4 }}>{msg.text}</div>}
          </>
        )}

        {open ? (
          <div className="flex min-h-0 flex-1 flex-col gap-1">
            <div className="glass flex items-center gap-2 rounded-xl px-2 py-1">
              <button
                type="button"
                onClick={() => { sfx.back(); setOpen(null); }}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10"
                style={{ touchAction: "manipulation" }}
                aria-label={t("chat.back")}
              >
                <Icon name="back" size={14} color="#cfe0ff" />
              </button>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1">
                  <span className="truncate text-[12px] font-extrabold text-white">{open.name}</span>
                  {creators.has(open.name.trim().toLowerCase()) && <CreatorBadge />}
                </span>
                <span className="block truncate text-[8px] font-bold text-[#fca5a5]">{t("chat.wipe")}</span>
              </span>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: open.online ? "#34d399" : "#64748b" }} />
            </div>
            <div ref={threadRef} className="scroll-y min-h-0 flex-1 rounded-xl border border-white/10 bg-black/25 p-1.5">
              {thread.length === 0 && (
                <div className="grid h-full place-items-center px-3 text-center text-[11px] font-bold text-white/40">{t("chat.empty")}</div>
              )}
              <div className="flex flex-col gap-1">
                {thread.map((m) => (
                  <div
                    key={m.id}
                    className={m.mine
                      ? "ms-auto max-w-[80%] rounded-xl rounded-br-sm px-2 py-1 text-[11px] font-bold text-white"
                      : "me-auto max-w-[80%] rounded-xl rounded-bl-sm px-2 py-1 text-[11px] font-bold text-white/90"}
                    style={{ background: m.mine ? "linear-gradient(180deg,#2563eb,#1d4ed8)" : "rgba(255,255,255,.1)" }}
                  >
                    <div style={{ unicodeBidi: "plaintext", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{m.body}</div>
                    <div className="mt-0.5 text-end text-[8px] font-bold text-white/40">
                      {new Date(m.at).toLocaleTimeString(lang === "fa" ? "fa-IR" : "en-GB", { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, 300))}
                onKeyDown={(e) => { if (e.key === "Enter") void send(); }}
                placeholder={t("chat.placeholder")}
                maxLength={300}
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-2 py-1.5 text-[12px] font-bold text-white outline-none placeholder:text-white/30"
              />
              <Btn variant="green" disabled={!draft.trim() || sending} onClick={() => void send()} className="shrink-0 px-3 py-1.5 text-[11px]">
                {t("chat.send")}
              </Btn>
            </div>
          </div>
        ) : (
        <div className="scroll-y min-h-0 flex-1 pe-0.5">
          <div className="flex flex-col gap-1">
            {rows.map((r) => (
              <div key={r.name} className="glass flex items-center gap-2 rounded-xl px-2 py-1.5">
                <span className="relative">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1e293b] text-[11px] font-black text-white/80">{(r.name || "?").slice(0, 1)}</span>
                  <span className="absolute -bottom-0.5 -end-0.5 h-2.5 w-2.5 rounded-full border border-black/60" style={{ background: r.online ? "#34d399" : "#64748b" }} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1">
                    <span className="truncate text-[12px] font-extrabold text-white">{r.name}</span>
                    {creators.has(r.name.trim().toLowerCase()) && <CreatorBadge />}
                  </span>
                  <span className="block truncate text-[9px] font-bold text-white/40">
                    {inbox[r.name]?.last ? inbox[r.name].last : r.online ? t("friends.online") : t("friends.offline")}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => openChat(r)}
                  className="relative grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#38bdf8]/20 ring-1 ring-[#38bdf8]/40"
                  style={{ touchAction: "manipulation" }}
                  aria-label={t("friends.chat")}
                >
                  <Icon name="chat" size={13} color="#bae6fd" />
                  {inbox[r.name]?.unread ? (
                    <span className="absolute -end-1 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-[#ef4444] px-0.5 text-[8px] font-black leading-none text-white">
                      {inbox[r.name].unread > 9 ? "9+" : inbox[r.name].unread}
                    </span>
                  ) : null}
                </button>
                <Btn variant="dark" onClick={() => { void removeFriend(r.name).then(load); }} className="px-2 py-0.5 text-[10px]">
                  <Icon name="cross" size={11} color="rgba(255,255,255,.7)" />
                </Btn>
              </div>
            ))}
            {!busy && rows.length === 0 && (
              <div className="glass-dark rounded-xl px-3 py-5 text-center text-[11px] font-bold text-white/50">
                {me ? t("friends.empty") : t("board.offline")}
              </div>
            )}
            {busy && rows.length === 0 && <div className="h-8 animate-pulse rounded-xl bg-white/5" />}
          </div>
        </div>
        )}
        <div className="shrink-0 text-center text-[9px] font-bold text-white/30">
          {cloudKnown() && !authUser() ? t("friends.needAccount") : ""}
        </div>
      </div>
    </ScreenFrame>
  );
}

/* ------------------------------------------------------------------ */
/* account                                                              */
/* ------------------------------------------------------------------ */
export function AccountScreen({ back }: { back: () => void }) {
  const t = useT();
  const [user, setUser] = useState(() => authUser());
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  const run = async (mode: "in" | "up") => {
    if (!email.includes("@") || pass.length < 6) {
      setErr(t("acct.error"));
      return;
    }
    setBusy(true);
    setErr("");
    setInfo("");
    try {
      const u = mode === "in" ? await signIn(email.trim(), pass) : await signUp(email.trim(), pass);
      setUser(u);
      // pull the account copy of the wallet / inventory into this device
      void syncNow();
      const g = await claimGrants();
      if (g.coins || g.gems) setInfo(`${g.coins ? `+${g.coins} coins ` : ""}${g.gems ? `+${g.gems} gems` : ""}`);
      setPass("");
    } catch {
      setErr(t("acct.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenFrame title={t("acct.title")} onBack={back}>
      <div className="mx-auto flex h-full w-full max-w-[520px] flex-col justify-center gap-1.5">
        {user ? (
          <>
            <div className="glass flex items-center gap-2 rounded-xl px-2 py-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#34d399]/25">
                <Icon name="user" size={18} color="#6ee7b7" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-extrabold uppercase tracking-widest text-white/45">{t("acct.signed", { n: "" })}</div>
                <div className="truncate text-[13px] font-extrabold text-white">{user.email}</div>
              </div>
              <Btn
                variant="dark"
                onClick={() => {
                  signOut();
                  setUser(null);
                  sfx.back();
                }}
                className="px-2 py-0.5 text-[10px]"
              >
                {t("acct.signout")}
              </Btn>
            </div>
            <div className="glass-dark flex items-start gap-1.5 rounded-xl px-3 py-2 text-[10px] font-bold text-[#a7f3d0]">
              <Icon name="check" size={12} stroke={3} color="#6ee7b7" />
              <span>{t("acct.syncOn")}</span>
            </div>
          </>
        ) : (
          <>
            <div className="glass rounded-xl px-3 py-2 text-[11px] font-bold text-white/70">{t("acct.syncOff")}</div>
            <div className="glass flex flex-col gap-1 rounded-xl p-2">
              <label className="text-[9px] font-extrabold uppercase tracking-widest text-white/45">{t("acct.email")}</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                inputMode="email"
                autoCapitalize="none"
                className="rounded-lg bg-black/45 px-2 py-1 text-[12px] font-bold text-white outline-none"
                placeholder="you@mail.com"
              />
              <label className="mt-1 text-[9px] font-extrabold uppercase tracking-widest text-white/45">{t("acct.password")}</label>
              <input
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                type="password"
                className="rounded-lg bg-black/45 px-2 py-1 text-[12px] font-bold text-white outline-none"
                placeholder="••••••"
              />
              {err && <div className="text-[10px] font-bold text-[#fca5a5]">{err}</div>}
              {info && <div className="text-[10px] font-bold text-[#86efac]">{info}</div>}
              <div className="mt-1 flex gap-1.5">
                <Btn variant="green" disabled={busy} onClick={() => void run("in")} className="flex-1 py-1 text-[12px]">
                  {busy ? t("acct.busy") : t("acct.signin")}
                </Btn>
                <Btn variant="purple" disabled={busy} onClick={() => void run("up")} className="flex-1 py-1 text-[12px]">
                  {t("acct.signup")}
                </Btn>
              </div>
            </div>
          </>
        )}
        <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-white/30">
          <IconGear size={11} /> {t("acct.title")}
        </div>
      </div>
    </ScreenFrame>
  );
}
