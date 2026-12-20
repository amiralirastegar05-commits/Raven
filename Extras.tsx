import { useEffect, useMemo, useRef, useState } from "react";
import friendsArt from "./assets/friends-art.webp";
import { Btn, Coin, GemChip, IconGear, Meter, Panel, PanelHead, ScreenFrame, TabStrip } from "./common";
import { Icon } from "./icons";
import { sfx } from "./audio";
import { useLang, useT } from "./i18n";
import { addGems } from "./storage";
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

/* ------------------------------------------------------------------ */
/* missions + achievements                                              */
/* ------------------------------------------------------------------ */
export function MissionsScreen({ back }: { back: () => void }) {
  const t = useT();
  const fa = useLang() === "fa";
  const [tab, setTab] = useState<"daily" | "ach">("daily");
  const missions = missionList();
  const achs = achList();
  const doneCount = missions.filter((m) => m.done).length;
  const [streak, setStreak] = useState(() => streakInfo());
  const [streakMsg, setStreakMsg] = useState("");

  return (
    <ScreenFrame title={t("mis.title")} onBack={back} right={<GemChip />}>
      <div className="flex h-full flex-col gap-1.5">
        <TabStrip
          value={tab}
          onChange={(v) => setTab(v)}
          options={[
            { v: "daily", label: t("mis.daily"), icon: "calendar", color: "#22d3ee" },
            { v: "ach", label: t("mis.ach"), icon: "trophy", color: "#fbbf24" },
          ]}
        />

        {/* daily streak */}
        <Panel className="shrink-0 px-2 py-1.5" style={{ borderColor: "rgba(251,191,36,.45)" }}>
          <div className="flex items-center gap-1.5">
            <span className="grid h-[20px] w-[20px] shrink-0 place-items-center rounded-[6px]" style={{ background: "linear-gradient(180deg,#ffb457,#d9620a)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.55), 0 0 10px rgba(251,146,60,.5)" }}>
              <Icon name="flame" size={12} color="#3a1800" />
            </span>
            <span className="shrink-0 text-[10px] font-black text-[#ffe9a8]">
              {fa ? `${streak.n} روز زنجیره` : `${streak.n} day streak`}
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-[3px]">
              {Array.from({ length: 7 }).map((_, i) => (
                <span
                  key={i}
                  className="h-[6px] flex-1 rounded-full"
                  style={{
                    background: i < streak.n ? "linear-gradient(90deg,#f59e0b,#fde68a)" : "rgba(255,255,255,.12)",
                    boxShadow: i < streak.n ? "0 0 8px rgba(251,191,36,.7)" : undefined,
                  }}
                />
              ))}
            </span>
            <span className="shrink-0 text-[10px] font-black text-[#c4b5fd]">+{streakGems(streak.next)}</span>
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
              className={`shrink-0 rounded-[8px] px-2 py-[3px] text-[10px] font-black ${streak.ready ? "pill-green" : "pill"}`}
              style={{ touchAction: "manipulation", color: streak.ready ? undefined : "rgba(255,255,255,.45)" }}
            >
              {streak.ready ? (
                <span className="flex items-center gap-[3px]"><Icon name="gem" size={10} color="#b8ffd0" /> {fa ? "دریافت" : "claim"}</span>
              ) : fa ? "گرفته شد" : "claimed"}
            </button>
            {streakMsg && <span className="shrink-0 text-[10px] font-black text-[#86efac]">{streakMsg}</span>}
          </div>
        </Panel>

        {tab === "daily" && (
          <Panel className="shrink-0 px-2 py-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-white/70">
              <Icon name="gem" size={12} color="#c4b5fd" className="gem-pulse" />
              <span className="min-w-0 flex-1 truncate">{t("mis.allGems", { n: MISSION_ALL_GEMS })}</span>
              <span className="pill pill-violet shrink-0 px-1.5 py-[1px] text-[9px]">{t("home.missionsDone", { a: doneCount, b: missions.length })}</span>
            </div>
          </Panel>
        )}

        <div className="scroll-y min-h-0 flex-1 pe-0.5">
          <div className="flex flex-col gap-1.5">
            {tab === "daily" &&
              missions.map((m) => {
                const key = `mis.${m.id}` as const;
                const accent = m.claimed ? "#34d399" : m.done ? "#22d3ee" : "#64748b";
                return (
                  <Panel key={m.id} className="shrink-0 px-1.5 py-1" style={{ borderColor: `${accent}66` }}>
                    <div className="flex items-center gap-1.5">
                      <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px]" style={{ background: `${accent}26`, border: `1.5px solid ${accent}88`, boxShadow: m.done ? `0 0 12px ${accent}55` : undefined }}>
                        <Icon name={m.icon} size={14} color={accent} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-1">
                          <span className="min-w-0 flex-1 truncate text-[11px] font-extrabold text-white">{t(key as never, { n: m.target })}</span>
                          <span className="shrink-0 text-[9px] font-black text-white/45" dir="ltr">{m.progress}/{m.target}</span>
                        </span>
                        <span className="mt-[3px] flex items-center gap-1.5">
                          <span className="min-w-0 flex-1"><Meter value={m.progress / m.target} color={accent} height={6} /></span>
                          <RewardChips coins={m.coins} gems={m.gems} xp={m.xp} />
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={!m.done || m.claimed}
                        onClick={() => {
                          if (claimMission(m.id)) sfx.win();
                        }}
                        className={`shrink-0 rounded-[8px] px-2 py-[4px] text-[10px] font-black ${m.claimed ? "pill-green" : m.done ? "cta-green text-white" : "pill"}`}
                        style={{ touchAction: "manipulation", color: !m.done && !m.claimed ? "rgba(255,255,255,.45)" : undefined }}
                      >
                        {m.claimed ? (
                          <span className="flex items-center gap-[3px]"><Icon name="check" size={10} color="#b8ffd0" /> {t("mis.claimed")}</span>
                        ) : m.done ? (
                          <span className="flex items-center gap-[3px]"><Icon name="gift" size={10} color="#fff" /> {t("mis.claim")}</span>
                        ) : (
                          `${m.progress}/${m.target}`
                        )}
                      </button>
                    </div>
                  </Panel>
                );
              })}

            {tab === "ach" &&
              achs.map((a) => {
                const accent = a.claimed ? "#34d399" : a.done ? "#fbbf24" : "#64748b";
                return (
                  <Panel key={a.id} className="shrink-0 px-1.5 py-1" style={{ borderColor: `${accent}66` }}>
                    <div className="flex items-center gap-1.5">
                      <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px]" style={{ background: `${accent}26`, border: `1.5px solid ${accent}88`, boxShadow: a.done ? `0 0 12px ${accent}55` : undefined }}>
                        <Icon name={a.icon} size={14} color={accent} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-1">
                          <span className="min-w-0 flex-1 truncate text-[11px] font-extrabold text-white">{t(("ach." + a.id) as never, { n: a.goal })}</span>
                          <span className="shrink-0 text-[9px] font-black text-white/45" dir="ltr">{Math.round(a.progress * 100)}%</span>
                        </span>
                        <span className="mt-[3px] flex items-center gap-1.5">
                          <span className="min-w-0 flex-1"><Meter value={a.progress} color={accent} height={6} /></span>
                          <RewardChips coins={a.coins} gems={a.gems} />
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={!a.done || a.claimed}
                        onClick={() => {
                          if (claimAchievement(a.id)) sfx.win();
                        }}
                        className={`shrink-0 rounded-[8px] px-2 py-[4px] text-[10px] font-black ${a.claimed ? "pill-green" : a.done ? "cta-green text-white" : "pill"}`}
                        style={{ touchAction: "manipulation", color: !a.done && !a.claimed ? "rgba(255,255,255,.45)" : undefined }}
                      >
                        {a.claimed ? (
                          <span className="flex items-center gap-[3px]"><Icon name="check" size={10} color="#b8ffd0" /> {t("mis.claimed")}</span>
                        ) : a.done ? (
                          <span className="flex items-center gap-[3px]"><Icon name="gift" size={10} color="#fff" /> {t("mis.claim")}</span>
                        ) : (
                          t("ach.locked")
                        )}
                      </button>
                    </div>
                  </Panel>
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
          <span className="absolute inset-0 rounded-full" style={{ boxShadow: "0 0 0 4px rgba(255,215,102,.6), 0 0 0 8px rgba(16,22,44,.95), 0 0 46px rgba(168,85,247,.55)" }} />
          <span className="pointer-events-none absolute -inset-3 rounded-full" style={{ background: "radial-gradient(circle at 50% 50%, rgba(168,85,247,.22), transparent 68%)", filter: "blur(6px)" }} />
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
          <div className="pn pn-edge anim-pop flex items-center gap-2 rounded-[10px] px-3 py-1.5">
            <Icon name={won.icon} size={18} color="#ffe27a" />
            <span className="font-display text-[13px] text-white">{t("wheel.won", { n: `${won.amount} ${won.kind === "gems" ? t("menu.gems") : won.kind === "xp" ? "XP" : fa ? "سکه" : "coins"}` })}</span>
          </div>
        ) : (
          <div className="pn relative rounded-[10px] px-3 py-1 text-center text-[10px] font-bold text-white/65" style={{ borderColor: "rgba(126,164,255,.22)" }}>{t("wheel.hint")}</div>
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
      {open ? (
        <div className="flex h-full flex-col gap-1.5">
          <Panel className="shrink-0">
            <div className="flex items-center gap-2 px-2 py-1.5">
              <button
                type="button"
                onClick={() => { sfx.back(); setOpen(null); }}
                className="pn pn-edge grid h-7 w-7 shrink-0 place-items-center rounded-[8px]"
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
                <span className="flex items-center gap-1 text-[8px] font-bold text-[#fca5a5]">
                  <Icon name="clock" size={8} color="#fca5a5" /> {t("chat.wipe")}
                </span>
              </span>
              <span className="pill shrink-0 px-1.5 py-[2px] text-[9px]" style={{ color: open.online ? "#b8ffd0" : "rgba(255,255,255,.55)", borderColor: open.online ? "rgba(52,211,153,.7)" : "rgba(255,255,255,.18)" }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: open.online ? "#34d399" : "#64748b" }} />
                {open.online ? t("friends.online") : t("friends.offline")}
              </span>
            </div>
          </Panel>

          <Panel className="flex min-h-0 flex-1 flex-col">
            <div ref={threadRef} className="scroll-y min-h-0 flex-1 p-2">
              {thread.length === 0 && (
                <div className="grid h-full place-items-center px-3 text-center text-[11px] font-bold text-white/40">{t("chat.empty")}</div>
              )}
              <div className="flex flex-col gap-1.5">
                {thread.map((m) => (
                  <div
                    key={m.id}
                    className={m.mine
                      ? "ms-auto max-w-[80%] rounded-[12px] rounded-br-sm px-2 py-1 text-[11px] font-bold text-white"
                      : "me-auto max-w-[80%] rounded-[12px] rounded-bl-sm px-2 py-1 text-[11px] font-bold text-white/90"}
                    style={{
                      background: m.mine ? "linear-gradient(180deg,#3b82f6,#1d4ed8)" : "linear-gradient(180deg, rgba(38,52,92,.95), rgba(12,18,36,.95))",
                      border: m.mine ? "1px solid rgba(147,197,253,.45)" : "1px solid rgba(126,164,255,.22)",
                      boxShadow: m.mine ? "inset 0 1px 0 rgba(255,255,255,.28), 0 6px 14px rgba(2,6,20,.5)" : "inset 0 1px 0 rgba(255,255,255,.12)",
                    }}
                  >
                    <div style={{ unicodeBidi: "plaintext", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{m.body}</div>
                    <div className="mt-0.5 text-end text-[8px] font-bold text-white/40">
                      {new Date(m.at).toLocaleTimeString(lang === "fa" ? "fa-IR" : "en-GB", { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 border-t border-white/10 px-2 py-1.5">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, 300))}
                onKeyDown={(e) => { if (e.key === "Enter") void send(); }}
                placeholder={t("chat.placeholder")}
                maxLength={300}
                className="min-w-0 flex-1 rounded-[9px] border border-white/15 bg-black/45 px-2 py-1.5 text-[12px] font-bold text-white outline-none placeholder:text-white/30"
              />
              <button
                type="button"
                disabled={!draft.trim() || sending}
                onClick={() => void send()}
                className="cta-green shrink-0 rounded-[9px] px-3 py-1.5 text-[11px] font-black text-white"
                style={{ touchAction: "manipulation", opacity: !draft.trim() || sending ? 0.6 : 1 }}
              >
                {t("chat.send")}
              </button>
            </div>
          </Panel>
        </div>
      ) : (
        <div className="flex h-full gap-2.5">
          {/* my friends */}
          <Panel className="flex min-w-0 flex-[1.4] flex-col">
            <PanelHead
              icon="users"
              color="#a78bfa"
              title={t("friends.title")}
              right={<span className="pill shrink-0 px-1.5 py-[1px] text-[9px] text-white/70" dir="ltr">{rows.length}</span>}
            />
            <div className="relative shrink-0 overflow-hidden">
              <img src={friendsArt} alt="" draggable={false} className="h-[clamp(54px,15vh,120px)] w-full object-cover" style={{ objectPosition: "50% 34%" }} />
              <span className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(6,10,22,.05) 0%, rgba(6,10,22,.35) 55%, rgba(9,14,30,.96) 100%)" }} />
              {!busy && rows.length === 0 && (
                <div className="absolute inset-x-0 bottom-1 px-2 text-center">
                  <div className="font-display text-outline text-[clamp(11px,3.2vh,16px)] text-white">{me ? t("friends.empty") : t("board.offline")}</div>
                  <div className="mt-0.5 text-[9px] font-bold text-white/60">{t("friends.emptyHint")}</div>
                </div>
              )}
            </div>
            <div className="scroll-y min-h-0 flex-1 p-1.5">
              <div className="flex flex-col gap-1.5">
                {rows.map((r) => (
                  <div
                    key={r.name}
                    className="pn relative flex items-center gap-2 overflow-hidden rounded-[11px] px-2 py-1.5"
                    style={{ borderColor: r.online ? "rgba(52,211,153,.45)" : "rgba(126,164,255,.22)" }}
                  >
                    <span className="relative">
                      <span
                        className="grid h-8 w-8 place-items-center rounded-[8px] text-[13px] font-black text-white"
                        style={{ background: "linear-gradient(180deg, rgba(74,96,160,.95), rgba(14,22,44,.95))", border: "1px solid rgba(126,164,255,.35)" }}
                      >
                        {(r.name || "?").slice(0, 1)}
                      </span>
                      <span
                        className="absolute -bottom-0.5 -end-0.5 h-2.5 w-2.5 rounded-full border border-black/60"
                        style={{ background: r.online ? "#34d399" : "#64748b", boxShadow: r.online ? "0 0 8px #34d399" : undefined }}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1">
                        <span className="truncate text-[12px] font-extrabold text-white">{r.name}</span>
                        {creators.has(r.name.trim().toLowerCase()) && <CreatorBadge compact />}
                      </span>
                      <span className="block truncate text-[9px] font-bold text-white/40">
                        {inbox[r.name]?.last ? inbox[r.name].last : r.online ? t("friends.online") : t("friends.offline")}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => openChat(r)}
                      className="relative grid h-7 w-7 shrink-0 place-items-center rounded-[8px]"
                      style={{ touchAction: "manipulation", background: "rgba(56,189,248,.16)", border: "1px solid rgba(56,189,248,.5)" }}
                      aria-label={t("friends.chat")}
                    >
                      <Icon name="chat" size={13} color="#bae6fd" />
                      {inbox[r.name]?.unread ? (
                        <span className="absolute -end-1 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-[#ef4444] px-0.5 text-[8px] font-black leading-none text-white">
                          {inbox[r.name].unread > 9 ? "9+" : inbox[r.name].unread}
                        </span>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      onClick={() => { void removeFriend(r.name).then(load); }}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px]"
                      style={{ touchAction: "manipulation", background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.14)" }}
                      aria-label="remove"
                    >
                      <Icon name="cross" size={11} color="rgba(255,255,255,.7)" />
                    </button>
                  </div>
                ))}

                {busy && rows.length === 0 && <div className="h-10 animate-pulse rounded-[11px] bg-white/5" />}
              </div>
            </div>
            <div className="shrink-0 border-t border-white/10 px-2 py-1 text-center text-[9px] font-bold text-white/35">
              {cloudKnown() && !authUser() ? t("friends.needAccount") : t("friends.hint")}
            </div>
          </Panel>

          {/* code + add */}
          <div className="flex w-[40%] min-w-[168px] max-w-[290px] flex-col gap-2.5">
            <Panel className="shrink-0">
              <PanelHead
                icon="link"
                color="#22d3ee"
                title={t("friends.code")}
                right={<span className="pill shrink-0 px-1.5 py-[1px] text-[8px] text-[#a5f3fc]">ID</span>}
              />
              <div className="flex items-center gap-1.5 p-2">
                <span className="pn relative flex-1 overflow-hidden rounded-[9px] px-2 py-1 text-center">
                  <span className="font-display text-outline text-[clamp(13px,3.8vh,19px)] tracking-[0.18em] text-[#e0f2fe]" dir="ltr">
                    {me?.code ?? "— — — — — —"}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={!me?.code}
                  onClick={() => {
                    if (!me?.code) return;
                    navigator.clipboard?.writeText(me.code).catch(() => {});
                    setMsg({ text: t("friends.copied"), ok: true });
                  }}
                  className="shrink-0 rounded-[9px] px-2 py-1.5 text-[10px] font-black"
                  style={{
                    touchAction: "manipulation",
                    background: "linear-gradient(180deg,#67e8f9,#0e7490)",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 14px rgba(34,211,238,.45)",
                    color: "#04212b",
                    opacity: me?.code ? 1 : 0.5,
                  }}
                >
                  <span className="flex items-center gap-1"><Icon name="link" size={11} color="#04212b" /> {t("friends.copy")}</span>
                </button>
              </div>
            </Panel>

            <Panel className="flex min-h-0 flex-1 flex-col">
              <PanelHead icon="plus" color="#4ade80" title={t("friends.add")} />
              <div className="flex flex-1 flex-col gap-1.5 p-2">
                <div className="flex items-center gap-1 rounded-[9px] px-2 py-1.5" style={{ background: "rgba(4,8,18,.7)", border: "1px solid rgba(126,164,255,.28)" }}>
                  <Icon name="search" size={14} color="rgba(255,255,255,.45)" />
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
                    placeholder={t("friends.addHint")}
                    className="min-w-0 flex-1 bg-transparent text-[12px] font-bold tracking-wider text-white outline-none placeholder:text-white/30"
                    dir="ltr"
                  />
                </div>
                <button
                  type="button"
                  disabled={code.trim().length < 4 || busy}
                  onClick={add}
                  className="cta-green w-full rounded-[10px] py-1.5 font-display text-[13px] tracking-wide text-white"
                  style={{ touchAction: "manipulation", opacity: code.trim().length < 4 || busy ? 0.55 : 1 }}
                >
                  {t("friends.add")}
                </button>
                {msg && <div className={`text-center text-[10px] font-bold ${msg.ok ? "text-[#86efac]" : "text-[#fca5a5]"}`}>{msg.text}</div>}
              </div>
            </Panel>
          </div>
        </div>
      )}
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
      <div className="mx-auto flex h-full w-full max-w-[560px] flex-col justify-center gap-2">
        {user ? (
          <>
            <Panel>
              <PanelHead icon="user" color="#4ade80" title={t("acct.title")} right={<span className="pill pill-green shrink-0 px-1.5 py-[1px] text-[8px]">{t("acct.signed", { n: "" })}</span>} />
              <div className="flex items-center gap-2 p-2">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[9px]" style={{ background: "linear-gradient(180deg,#4ade80,#15803d)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.55), 0 0 14px rgba(52,211,153,.5)" }}>
                  <Icon name="user" size={19} color="#04220f" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-extrabold text-white" dir="ltr">{user.email}</div>
                  <div className="flex items-center gap-1 text-[9px] font-bold text-[#a7f3d0]">
                    <Icon name="check" size={10} stroke={3} color="#6ee7b7" /> {t("acct.syncOn")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    setUser(null);
                    sfx.back();
                  }}
                  className="pill shrink-0 px-2 py-[3px] text-[10px] text-white/80"
                  style={{ touchAction: "manipulation" }}
                >
                  {t("acct.signout")}
                </button>
              </div>
            </Panel>
          </>
        ) : (
          <>
            <Panel>
              <PanelHead icon="link" color="#38bdf8" title={t("acct.title")} right={<span className="pill shrink-0 px-1.5 py-[1px] text-[8px] text-white/60">SYNC</span>} />
              <div className="flex flex-col gap-1.5 p-2">
                <div className="rounded-[9px] px-2 py-1 text-[10px] font-bold leading-snug text-white/60" style={{ background: "rgba(6,10,22,.5)", border: "1px solid rgba(126,164,255,.16)" }}>
                  {t("acct.syncOff")}
                </div>
                <label className="text-[9px] font-black uppercase tracking-widest text-white/40">{t("acct.email")}</label>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  inputMode="email"
                  autoCapitalize="none"
                  dir="ltr"
                  className="rounded-[9px] px-2 py-1.5 text-[12px] font-bold text-white outline-none"
                  style={{ background: "rgba(4,8,18,.7)", border: "1px solid rgba(126,164,255,.3)" }}
                  placeholder="you@mail.com"
                />
                <label className="mt-0.5 text-[9px] font-black uppercase tracking-widest text-white/40">{t("acct.password")}</label>
                <input
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  type="password"
                  dir="ltr"
                  className="rounded-[9px] px-2 py-1.5 text-[12px] font-bold text-white outline-none"
                  style={{ background: "rgba(4,8,18,.7)", border: "1px solid rgba(126,164,255,.3)" }}
                  placeholder="••••••"
                />
                {err && <div className="text-center text-[10px] font-bold text-[#fca5a5]">{err}</div>}
                {info && <div className="text-center text-[10px] font-bold text-[#86efac]">{info}</div>}
                <div className="mt-1 flex gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run("in")}
                    className="cta-green flex-1 rounded-[10px] py-1.5 text-[12px] font-black text-white"
                    style={{ touchAction: "manipulation", opacity: busy ? 0.6 : 1 }}
                  >
                    {busy ? t("acct.busy") : t("acct.signin")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run("up")}
                    className="card-lift flex-1 rounded-[10px] py-1.5 text-[12px] font-black text-white"
                    style={{
                      touchAction: "manipulation",
                      opacity: busy ? 0.6 : 1,
                      background: "linear-gradient(180deg,#a855f7,#6d28d9)",
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), 0 0 16px rgba(168,85,247,.45)",
                    }}
                  >
                    {t("acct.signup")}
                  </button>
                </div>
              </div>
            </Panel>
          </>
        )}
        <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-white/30">
          <IconGear size={11} /> {t("acct.title")}
        </div>
      </div>
    </ScreenFrame>
  );
}

