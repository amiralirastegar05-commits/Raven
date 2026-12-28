import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Panel, PanelHead, TabStrip, Btn, Pick } from "./common";
import { Icon } from "./icons";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { addCoins, addGems, useSave } from "./storage";
import { useGlobalChat } from "./globalChat";
import { BOARD_MODES, MODES } from "./modes";
import {
  addFriend, authUser, chatInbox, chatList, chatSend, claimPeriodPrize, cloudMe, fetchPeriodBoard,
  formatBoardValue, friendList, inviteFriend, removeFriend,
  type BoardPeriod, type BoardRow, type ChatMsg, type ChatPing, type FriendRow, type MeInfo,
} from "./cloud";

type Tab = "board" | "friends" | "chat";

const PERIODS: { id: BoardPeriod; fa: string; en: string }[] = [
  { id: "day", fa: "امروز", en: "today" },
  { id: "week", fa: "هفته", en: "week" },
  { id: "month", fa: "ماه", en: "month" },
  { id: "year", fa: "سال", en: "year" },
  { id: "all", fa: "کل", en: "all" },
];

const MEDAL = ["#fbbf24", "#cbd5e1", "#d97706"];

/** everything social is behind an account: rank, chat and online rooms */
function AccountGate({ fa, what }: { fa: boolean; what: string }) {
  return (
    <div className="rounded-[10px] border border-amber-400/35 bg-amber-400/10 px-3 py-4 text-center">
      <div className="text-[13px] font-black text-amber-200">{fa ? "اول حساب بساز" : "an account is required"}</div>
      <p className="mx-auto mt-1 max-w-[34ch] text-[10px] font-bold leading-5 text-amber-100/70">
        {fa
          ? `${what} برای هر بازیکن یکتا نگه داشته می‌شود، پس بدون حساب کاربری در دسترس نیست. از بخش «حساب» با ایمیل یکی بساز — روی گوشی خودت همه‌چیز آفلاین کار می‌کند.`
          : `${what} has to be tied to a real player, so it needs an account. Create one from the account screen — everything else keeps working offline on this device.`}
      </p>
    </div>
  );
}

/** ranking, friends, persistent 24h lobby chat, and direct invites */
export default function SocialScreen({ back, start = "board", onRoom }: { back: () => void; start?: Tab; onRoom?: (code: string) => void }) {
  const lang = useLang();
  const fa = lang === "fa";
  const t = (a: string, b: string) => (fa ? a : b);
  const save = useSave();
  const [tab, setTab] = useState<Tab>(start);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState(authUser());

  const [board, setBoard] = useState<BoardRow[]>([]);
  const [mode, setMode] = useState<string>(BOARD_MODES[0]);
  const [period, setPeriod] = useState<BoardPeriod>("day");
  const [onlyOnline, setOnlyOnline] = useState(false);

  const [me, setMe] = useState<MeInfo | null>(null);
  const [friends, setFriends] = useState<FriendRow[]>([]);
  const [inbox, setInbox] = useState<Record<string, ChatPing>>({});
  const [code, setCode] = useState("");

  /** "global" is the public lobby channel; any other value is a friend's name */
  const [chan, setChan] = useState<string>("global");
  const gc = useGlobalChat();
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => { if (!BOARD_MODES.includes(mode as (typeof BOARD_MODES)[number])) setMode(BOARD_MODES[0]); }, [mode]);

  const loadBoard = useCallback(async () => {
    if (!authUser()) return;
    setBusy(true);
    const rows = await fetchPeriodBoard(mode, period, 25, onlyOnline);
    setBoard(rows);
    setBusy(false);
  }, [mode, period, onlyOnline]);

  const loadFriends = useCallback(async () => {
    if (!authUser()) { setUser(null); return; }
    setBusy(true);
    setMe(await cloudMe());
    const list = await friendList();
    setFriends(list);
    setInbox(await chatInbox());
    setUser(authUser());
    setBusy(false);
  }, []);

  useEffect(() => { if (tab === "board" && authUser()) void loadBoard(); }, [tab, loadBoard]);
  useEffect(() => { if (tab !== "board") void loadFriends(); }, [tab, loadFriends]);

  const with_ = chan === "global" ? null : chan;
  useEffect(() => {
    if (!with_) return;
    let alive = true;
    const tick = async () => {
      const rows = await chatList(with_);
      if (alive) setChat(rows);
    };
    void tick();
    const id = window.setInterval(tick, 6000);
    return () => { alive = false; window.clearInterval(id); };
  }, [with_]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [chat.length, gc.msgs.length, chan]);

  const unread = useMemo(() => Object.entries(inbox).reduce((n, [, p]) => n + (p.unread || 0), 0), [inbox]);
  /* mark global chat as actively watched while open so unread stays at 0 */
  useEffect(() => {
    const active = tab === "chat" && chan === "global";
    gc.setWatching(active);
    if (active) void gc.refresh();
    return () => gc.setWatching(false);
  }, [tab, chan]);

  const myName = me?.name || save.name;

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setMsg("");
    if (chan === "global") {
      const r = await gc.send(body);
      setSending(false);
      if (!r.ok) {
        sfx.error();
        setMsg(
          r.reason === "rate_limit"
            ? t("۳ ثانیه صبر کن و دوباره بفرست", "wait 3 seconds between messages")
            : t("پیام ارسال نشد · اتصال را چک کن", "failed to send · check connection")
        );
        return;
      }
      setDraft("");
      sfx.click();
      return;
    }
    if (!with_) { setSending(false); return; }
    const r = await chatSend(with_, body);
    setSending(false);
    if (!r.ok) { setMsg(r.reason || "error"); sfx.error(); return; }
    setDraft("");
    sfx.click();
    setChat(await chatList(with_));
  };

  const quickInvite = async (friendName: string) => {
    const roomCode = Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z0-9]/g, "X");
    const r = await inviteFriend(roomCode, save.map || "island", "duel", friendName);
    if (r.ok) {
      sfx.buy();
      setMsg(t(`دعوت برای ${friendName} فرستاده شد (${roomCode})`, `invite sent to ${friendName} (${roomCode})`));
      onRoom?.(roomCode);
    } else {
      sfx.error();
      setMsg(r.reason || t("دعوت ارسال نشد", "invite failed"));
    }
  };

  return (
    <div className="absolute inset-0 z-40 flex flex-col p-2" dir={fa ? "rtl" : "ltr"} style={{ background: "linear-gradient(180deg,#0a1224,#04060e)" }}>
      <Panel className="flex min-h-0 flex-1 flex-col p-2">
        <PanelHead icon="trophy" color="#fbbf24" title={t("رتبه‌بندی و دوستان", "Ranking & friends")} right={
          <button type="button" onClick={() => { sfx.back(); back(); }} className="rounded-full border border-white/20 px-2 py-1 text-[11px] font-black text-white/70">
            {t("بازگشت", "back")}
          </button>
        } />
        <TabStrip<Tab>
          value={tab}
          onChange={(v) => { sfx.click(); setTab(v); setMsg(""); }}
          options={[
            { v: "board", label: t("رتبه‌بندی", "ranking") },
            { v: "friends", label: t("دوستان", "friends") },
            { v: "chat", label: unread + gc.unread ? `${t("گفتگو", "chat")} (${unread + gc.unread})` : t("گفتگو", "chat") },
          ]}
        />

        <div className="scroll-y mt-2 min-h-0 flex-1 space-y-1.5 text-[12px] text-white/80">
          {tab === "board" && !authUser() && (
            <AccountGate fa={fa} what={t("رتبه‌بندی", "the ranking")} />
          )}
          {tab === "board" && !!authUser() && (
            <>
              <div className="flex items-center gap-1.5">
                <Pick value={mode} className="flex-1" onChange={(v) => setMode(v)}
                  options={MODES.filter((m) => (BOARD_MODES as readonly string[]).includes(m.id)).map((m) => ({ v: m.id, label: fa ? m.fa : m.name }))} />
                <button type="button" onClick={() => { sfx.click(); setOnlyOnline((v) => !v); }}
                  className="rounded-[8px] border px-2 py-1 text-[10px] font-black"
                  style={{
                    borderColor: onlyOnline ? "rgba(34,211,238,.8)" : "rgba(255,255,255,.15)",
                    background: onlyOnline ? "rgba(34,211,238,.18)" : "rgba(255,255,255,.05)",
                    color: onlyOnline ? "#a5f3fc" : "rgba(255,255,255,.65)",
                  }}>
                  {onlyOnline ? t("فقط آنلاین", "online only") : t("همه", "all")}
                </button>
                <button type="button" onClick={() => void loadBoard()} className="rounded-[8px] border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-black text-white/70">
                  {busy ? "…" : t("بازخوانی", "refresh")}
                </button>
              </div>
              <div className="flex gap-1">
                {PERIODS.map((p) => (
                  <button key={p.id} type="button" onClick={() => { sfx.click(); setPeriod(p.id); }}
                    className="flex-1 rounded-[8px] border px-1 py-[4px] text-[10px] font-black"
                    style={{
                      borderColor: period === p.id ? "rgba(251,191,36,.85)" : "rgba(255,255,255,.14)",
                      background: period === p.id ? "linear-gradient(180deg,rgba(251,191,36,.28),rgba(251,191,36,.08))" : "transparent",
                      color: period === p.id ? "#fde68a" : "rgba(255,255,255,.55)",
                      boxShadow: period === p.id ? "0 0 12px rgba(251,191,36,.25)" : "none",
                    }}>
                    {fa ? p.fa : p.en}
                  </button>
                ))}
              </div>
              {board.length === 0 && (
                <div className="py-6 text-center text-[11px] text-white/40">{busy ? "…" : t("هنوز رکوردی این دوره ثبت نشده", "no scores in this period yet")}</div>
              )}
              {board.map((r) => (
                <div key={`${r.rank}-${r.name}`} className="flex items-center gap-1.5 rounded-[9px] border px-2 py-[6px]"
                  style={{
                    borderColor: r.isMe ? "rgba(34,211,238,.7)" : "rgba(255,255,255,.1)",
                    background: r.rank <= 3 ? `linear-gradient(90deg,${MEDAL[r.rank - 1]}22, rgba(8,13,28,.9) 60%)` : "rgba(255,255,255,.04)",
                  }}>
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-[6px] text-[10px] font-black"
                    style={{ background: r.rank <= 3 ? MEDAL[r.rank - 1] : "rgba(255,255,255,.1)", color: r.rank <= 3 ? "#1b1206" : "rgba(255,255,255,.6)" }}>
                    {r.rank}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-bold text-white/85">{r.name}{r.isMe ? t(" (تو)", " (you)") : ""}</span>
                  <b className="shrink-0 text-[12px] text-amber-200" dir="ltr">{formatBoardValue(mode, r.value)}</b>
                </div>
              ))}
              <Btn variant="green" silent className="w-full py-1.5 text-[12px]"
                onClick={async () => {
                  const r = await claimPeriodPrize(mode, period);
                  if (r.ok) {
                    if (r.coins) addCoins(r.coins);
                    if (r.gems) addGems(r.gems);
                    setMsg(t(`جایزه دریافت شد: ${r.coins ?? 0} ری‌کوین و ${r.gems ?? 0} الماس`, `prize claimed: ${r.coins ?? 0} RayCoins, ${r.gems ?? 0} gems`));
                    sfx.buy();
                  } else {
                    setMsg(r.reason === "already" ? t("جایزهٔ این دوره قبلاً دریافت شده", "already claimed this period") : (r.reason || "error"));
                    sfx.error();
                  }
                }}>
                {t("دریافت جایزهٔ دوره", "claim period prize")}
              </Btn>
            </>
          )}

          {tab === "friends" && (
            !user ? (
              <div className="rounded-[10px] border border-cyan-400/30 bg-cyan-400/10 px-2 py-2 text-[11px] leading-relaxed text-cyan-100">
                {t("برای دوستان و گفتگو اول از بخش «حساب» با ایمیل یک حساب بساز. رتبه‌بندی، چت و بازی آنلاین بدون حساب در دسترس نیستند.", "create an account from the account screen first. Ranking, chat and online play all need one.")}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between rounded-[9px] border border-white/10 bg-white/5 px-2 py-[6px]">
                  <span className="text-white/60">{t("کد دوستی من", "my friend code")}</span>
                  <b className="font-mono text-[13px] text-amber-200" dir="ltr">{me?.code ?? "—"}</b>
                </div>
                <div className="flex items-center gap-1.5">
                  <input value={code} onChange={(e) => setCode(e.target.value.trim())} dir="ltr" placeholder={t("کد دوست", "friend code")}
                    className="flex-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px]" />
                  <Btn variant="green" silent className="px-2 py-1 text-[11px]"
                    onClick={async () => {
                      const r = await addFriend(code);
                      setMsg(r.ok ? t("اضافه شد", "added") : r.reason || "error");
                      if (r.ok) sfx.buy(); else sfx.error();
                      setCode("");
                      await loadFriends();
                    }}>
                    {t("افزودن", "add")}
                  </Btn>
                </div>
                {friends.length === 0 && <div className="py-6 text-center text-[11px] text-white/40">{t("هنوز دوستی نداری — کدت را برای رفیقت بفرست", "no friends yet — send your code")}</div>}
                {friends.map((f) => (
                  <div key={f.name} className="flex items-center gap-1.5 rounded-[9px] border border-white/10 bg-white/5 px-2 py-[6px]">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: f.online ? "#34d399" : "#475569", boxShadow: f.online ? "0 0 6px #34d399" : "none" }} />
                    <span className="min-w-0 flex-1 truncate font-bold text-white/85">{f.name}</span>
                    {!!inbox[f.name]?.unread && <b className="rounded-full bg-cyan-500 px-1.5 text-[10px] font-black text-black">{inbox[f.name].unread}</b>}
                    <button type="button" onClick={() => void quickInvite(f.name)} className="rounded-[6px] border border-amber-400/45 px-1.5 py-[2px] text-[10px] text-amber-200">{t("دعوت", "invite")}</button>
                    <button type="button" onClick={() => { sfx.click(); setChan(f.name); setTab("chat"); }} className="rounded-[6px] border border-cyan-400/40 px-1.5 py-[2px] text-[10px] text-cyan-200">{t("چت", "chat")}</button>
                    <button type="button" onClick={async () => { await removeFriend(f.name); sfx.back(); await loadFriends(); }} className="rounded-[6px] border border-red-400/40 px-1.5 py-[2px] text-[10px] text-red-200">{t("حذف", "del")}</button>
                  </div>
                ))}
              </>
            )
          )}

          {tab === "chat" && (
            <>
              <div className="flex gap-1 overflow-x-auto pb-1">
                <button type="button" onClick={() => { sfx.click(); setChan("global"); }}
                  className="shrink-0 rounded-full border px-2 py-[3px] text-[10px] font-black"
                  style={{ borderColor: chan === "global" ? "rgba(251,191,36,.85)" : "rgba(255,255,255,.14)", color: chan === "global" ? "#fde68a" : "rgba(255,255,255,.6)" }}>
                  {t("گفتگوی عمومی", "lobby chat")}
                </button>
                {user && friends.map((f) => (
                  <button key={f.name} type="button" onClick={() => { sfx.click(); setChan(f.name); }}
                    className="shrink-0 rounded-full border px-2 py-[3px] text-[10px] font-black"
                    style={{ borderColor: chan === f.name ? "rgba(34,211,238,.8)" : "rgba(255,255,255,.14)", color: chan === f.name ? "#a5f3fc" : "rgba(255,255,255,.6)" }}>
                    {f.name}{inbox[f.name]?.unread ? " •" : ""}
                  </button>
                ))}
              </div>
              <div className="rounded-[10px] border border-white/10 bg-black/40 p-1.5">
                <div className="mb-1 flex items-center justify-between text-[10px] font-black text-cyan-200">
                  <span>{chan === "global" ? t("گفتگوی عمومی (۲۴ ساعته)", "lobby chat (24h history)") : chan}</span>
                  <span className="text-white/35">
                    {t("پیام‌ها بعد از ۲۴ ساعت پاک می‌شوند", "messages expire after 24h")}
                  </span>
                </div>
                <div className="scroll-y max-h-[38vh] min-h-[120px] space-y-1">
                  {(chan === "global" ? gc.msgs : chat).length === 0 && (
                    <div className="py-4 text-center text-[10px] text-white/35">{t("اولین پیام را بفرست", "say hi")}</div>
                  )}
                  {chan === "global"
                    ? gc.msgs.map((m) => (
                        <div key={m.id} className={`group flex items-start gap-1 ${m.mine ? "justify-end" : ""}`}>
                          <div className={`max-w-[85%] rounded-[8px] px-2 py-[3px] text-[11px] ${m.mine ? "bg-cyan-500/25 text-cyan-50" : "bg-white/8 text-white/80"}`}>
                            {!m.mine && <b className="me-1 text-[9px] font-black text-amber-200/80">{m.name}</b>}{m.body}
                          </div>
                          {!m.mine && (
                            <span className="flex shrink-0 gap-0.5 opacity-60">
                              {m.dbId && (
                                <button type="button" title={t("گزارش", "report")} onClick={async () => { await gc.report(m.dbId!); setMsg(t("گزارش ثبت شد", "reported")); }}
                                  className="rounded px-1 text-[9px] text-amber-200/80 hover:bg-white/10">⚑</button>
                              )}
                              <button type="button" title={t("بلاک", "block")} onClick={async () => { await gc.block(m.name); setMsg(t(`${m.name} بلاک شد`, `blocked ${m.name}`)); }}
                                className="rounded px-1 text-[9px] text-red-300/80 hover:bg-white/10">⊘</button>
                            </span>
                          )}
                        </div>
                      ))
                    : chat.map((m, i) => (
                        <div key={m.id ?? i} className={`max-w-[85%] rounded-[8px] px-2 py-[3px] text-[11px] ${m.mine ? "ms-auto bg-cyan-500/25 text-cyan-50" : "bg-white/8 text-white/80"}`}>
                          {m.body}
                        </div>
                      ))}
                  <div ref={endRef} />
                </div>
                {!user && chan === "global" && <AccountGate fa={fa} what={t("گفتگوی عمومی", "the public chat")} />}
                {(chan === "global" || user) && !!user && (
                  <div className="mt-1 flex items-center gap-1">
                    <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void send(); }}
                      maxLength={220} placeholder={t("پیام…", "message…")}
                      className="flex-1 rounded-[7px] border border-white/15 bg-black/40 px-2 py-1 text-[11px]" />
                    <button type="button" disabled={sending} onClick={() => void send()} className="rounded-[7px] bg-cyan-500 px-2 py-1 text-[11px] font-black text-black disabled:opacity-50">{sending ? "…" : t("بفرست", "send")}</button>
                  </div>
                )}
              </div>
            </>
          )}
          <div className="h-4 text-[11px] font-bold text-[#fde68a]">{msg}</div>
        </div>
      </Panel>
      <div className="pointer-events-none absolute bottom-1 end-2 opacity-25"><Icon name="users" size={16} color="#38bdf8" /></div>
      <span className="hidden">{myName}</span>
    </div>
  );
}
