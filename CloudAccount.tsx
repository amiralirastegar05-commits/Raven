import { useCallback, useEffect, useState } from "react";
import { Btn, Panel, PanelHead, Pick } from "./common";
import { Icon } from "./icons";
import { sfx } from "./audio";
import { addCoins, addGems, useSave } from "./storage";
import { BOARD_MODES, MODES } from "./modes";
import {
  addFriend, authUser, chatList, chatSend, claimGrants, cloudMe, fetchBoard, friendList, removeFriend,
  signIn, signOut, signUp, type BoardRow, type ChatMsg, type FriendRow, type MeInfo,
} from "./cloud";
import { pullCloud, pushCloud, syncNow, syncState, onSync, type SyncState } from "./sync";

type Tab = "account" | "board" | "friends";

const row = "flex items-center justify-between rounded-[8px] border border-white/10 bg-white/5 px-2 py-[5px] text-[11px]";

export default function CloudAccount({ back, start = "account", onSocial }: { back: () => void; start?: Tab; onSocial?: () => void }) {
  const fa = (localStorage.getItem("lang") || "fa") !== "en";
  const t = (a: string, b: string) => (fa ? a : b);
  const save = useSave();
  const [tab] = useState<Tab>(start);
  const [user, setUser] = useState(authUser());
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [st, setSt] = useState<SyncState>(syncState().state);
  const [board, setBoard] = useState<BoardRow[]>([]);
  const [mode, setMode] = useState<string>(BOARD_MODES[0]);
  const [me, setMe] = useState<MeInfo | null>(null);
  const [friends, setFriends] = useState<FriendRow[]>([]);
  const [code, setCode] = useState("");
  const [chatWith, setChatWith] = useState<string | null>(null);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");

  useEffect(() => { const off = onSync(setSt); return () => { off(); }; }, []);
  useEffect(() => { if (!BOARD_MODES.includes(mode as (typeof BOARD_MODES)[number])) setMode(BOARD_MODES[0]); }, [mode]);

  const loadBoard = useCallback(async () => {
    setBusy(true);
    const rows = await fetchBoard(mode, 20);
    setBoard(rows);
    setBusy(false);
  }, [mode]);

  const loadFriends = useCallback(async () => {
    setMe(await cloudMe());
    setFriends(await friendList());
  }, []);

  useEffect(() => { if (tab === "board") void loadBoard(); }, [tab, loadBoard]);
  useEffect(() => { if (tab === "friends" && user) void loadFriends(); }, [tab, user, loadFriends]);
  useEffect(() => {
    if (!chatWith) return;
    let alive = true;
    const tick = async () => {
      const msgs = await chatList(chatWith);
      if (alive) setChat(msgs);
    };
    void tick();
    const id = window.setInterval(tick, 8000);
    return () => { alive = false; window.clearInterval(id); };
  }, [chatWith]);

  const doAuth = async (kind: "in" | "up") => {
    if (!email.includes("@") || pass.length < 6) {
      setMsg(t("ایمیل و رمز (حداقل ۶ کاراکتر) را بزن", "enter an email and a 6+ char password"));
      sfx.error();
      return;
    }
    setBusy(true);
    try {
      const u = kind === "in" ? await signIn(email, pass) : await signUp(email, pass);
      setUser(u);
      setMsg(t("وارد شدی — ذخیرهٔ ابری وصل است", "signed in — cloud save connected"));
      sfx.buy();
      await syncNow();
    } catch (e) {
      setMsg(String((e as Error)?.message || t("ناموفق بود", "failed")));
      sfx.error();
    }
    setBusy(false);
  };

  return (
    <div className="c-account absolute inset-0 z-40 flex flex-col p-2" dir={fa ? "rtl" : "ltr"} style={{ background: "linear-gradient(180deg,#0a1224,#05070f)" }}>
      <Panel className="flex min-h-0 flex-1 flex-col p-2">
        <PanelHead icon="user" color="#38bdf8" title={t("حساب و ابر", "Account & cloud")} right={
          <button type="button" onClick={() => { sfx.back(); back(); }} className="rounded-full border border-white/20 px-2 py-1 text-[11px] font-black text-white/70">
            {t("بازگشت", "back")}
          </button>
        } />
        {/* this screen is only the account and the cloud save now: the ranking,
            friends and chat live in their own hub */}
        <div className="mt-1 flex items-center gap-1.5">
          <span className="pill pill-on px-2 py-[3px] text-[11px] font-black">{t("حساب و ابر", "account & cloud")}</span>
          {onSocial && (
            <button type="button" onClick={() => { sfx.click(); onSocial(); }}
              className="ms-auto rounded-[8px] border border-amber-300/50 bg-amber-300/10 px-2 py-[3px] text-[11px] font-black text-amber-100">
              {t("رتبه‌بندی و دوستان", "ranking & friends")} ›
            </button>
          )}
        </div>
        <div className="scroll-y mt-2 min-h-0 flex-1 space-y-1.5 text-[12px] text-white/80">
          {tab === "account" && (
            user ? (
              <>
                <div className={row}><span>{t("ایمیل", "email")}</span><b className="text-white" dir="ltr">{user.email}</b></div>
                <div className={row}><span>{t("همگام‌سازی", "sync")}</span><b className={st === "ok" ? "text-emerald-300" : st === "error" ? "text-red-300" : "text-amber-300"}>{st}</b></div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Btn variant="green" silent onClick={async () => { setBusy(true); const ok = await pushCloud(); setMsg(ok ? t("بکاپ ابری ذخیره شد", "cloud backup saved") : t("ناموفق", "failed")); setBusy(false); }} className="py-1.5 text-[12px]">
                    {busy ? "…" : t("بکاپ ابری", "cloud backup")}
                  </Btn>
                  <Btn variant="orange" silent onClick={async () => { setBusy(true); await pullCloud(); setMsg(t("از ابر بازیابی شد", "restored from cloud")); setBusy(false); }} className="py-1.5 text-[12px]">
                    {t("بازیابی از ابر", "restore")}
                  </Btn>
                  <Btn variant="dark" silent onClick={async () => { const g = await claimGrants(); if (g.coins) addCoins(g.coins); if (g.gems) addGems(g.gems); setMsg(`${g.coins} + ${g.gems} ◆`); }} className="py-1.5 text-[12px]">
                    {t("دریافت هدیهٔ ادمین", "claim grants")}
                  </Btn>
                  <Btn variant="dark" silent onClick={async () => { setBusy(true); await syncNow(); setBusy(false); }} className="py-1.5 text-[12px]">
                    {t("همگام‌سازی الان", "sync now")}
                  </Btn>
                </div>
                <div className={row}><span>{t("کیف پول محلی", "local wallet")}</span><b className="text-white">{save.coins.toLocaleString()} · {save.gems.toLocaleString()} ◆</b></div>
                <Btn variant="dark" silent onClick={() => { signOut(); setUser(null); setMsg(t("خارج شدی", "signed out")); sfx.back(); }} className="w-full py-1.5 text-[12px]">
                  {t("خروج از حساب", "sign out")}
                </Btn>
              </>
            ) : (
              <>
                <div className="rounded-[9px] border border-cyan-400/30 bg-cyan-400/10 px-2 py-1.5 text-[11px] leading-relaxed text-cyan-100">
                  {t("با حساب، سکه و اسکین و سطحت روی ابر ذخیره می‌شود و لیدربورد/دوستان فعال می‌شوند. بدون حساب هم بازی آفلاین کامل کار می‌کند.",
                     "with an account your coins, skins and level go to the cloud and leaderboard/friends unlock. Without one the offline game still works.")}
                </div>
                <input value={email} onChange={(e) => setEmail(e.target.value.trim())} dir="ltr" placeholder="email" className="w-full rounded-[8px] border border-white/15 bg-black/40 px-2 py-1.5 text-[12px]" />
                <input value={pass} onChange={(e) => setPass(e.target.value)} dir="ltr" type="password" placeholder="password" className="w-full rounded-[8px] border border-white/15 bg-black/40 px-2 py-1.5 text-[12px]" />
                <div className="grid grid-cols-2 gap-1.5">
                  <Btn variant="green" silent onClick={() => void doAuth("in")} className="py-1.5 text-[12px]">{busy ? "…" : t("ورود", "sign in")}</Btn>
                  <Btn variant="orange" silent onClick={() => void doAuth("up")} className="py-1.5 text-[12px]">{t("ثبت‌نام", "sign up")}</Btn>
                </div>
              </>
            )
          )}

          {tab === "board" && (
            <>
              <div className="flex items-center gap-1.5">
                <Pick value={mode} className="flex-1" onChange={(v) => setMode(v)}
                  options={MODES.filter((m) => (BOARD_MODES as readonly string[]).includes(m.id)).map((m) => ({ v: m.id, label: fa ? m.fa : m.name }))} />
                <Btn variant="dark" silent onClick={() => void loadBoard()} className="px-2 py-1 text-[11px]">{busy ? "…" : t("نوشدن", "refresh")}</Btn>
              </div>
              {board.length === 0 && <div className="py-4 text-center text-[11px] text-white/40">{t("چیزی ثبت نشده", "nothing yet")}</div>}
              {board.map((r) => (
                <div key={`${r.rank}-${r.name}`} className={row} style={{ borderColor: r.isMe ? "rgba(34,211,238,.6)" : undefined }}>
                  <span className="flex items-center gap-1.5"><b className="text-white/60">#{r.rank}</b> {r.name}</span>
                  <b className="text-cyan-300">{r.value.toLocaleString()}</b>
                </div>
              ))}
            </>
          )}

          {tab === "friends" && (
            !user ? (
              <div className="py-4 text-center text-[11px] text-white/45">{t("اول وارد حساب شو", "sign in first")}</div>
            ) : (
              <>
                <div className={row}><span>{t("کد دوستی من", "my friend code")}</span><b dir="ltr" className="text-white">{me?.code ?? "—"}</b></div>
                <div className="flex items-center gap-1.5">
                  <input value={code} onChange={(e) => setCode(e.target.value.trim())} dir="ltr" placeholder={t("کد دوست", "friend code")} className="flex-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px]" />
                  <Btn variant="green" silent onClick={async () => { const r = await addFriend(code); setMsg(r.ok ? t("اضافه شد", "added") : t("خطا", "error")); setCode(""); await loadFriends(); }} className="px-2 py-1 text-[11px]">{t("افزودن", "add")}</Btn>
                </div>
                {friends.map((f) => (
                  <div key={f.name} className={row}>
                    <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full" style={{ background: f.online ? "#34d399" : "#64748b" }} />{f.name}</span>
                    <span className="flex items-center gap-1">
                      <button type="button" onClick={() => setChatWith(f.name)} className="rounded-[6px] border border-white/15 px-1.5 py-[2px] text-[10px]">{t("چت", "chat")}</button>
                      <button type="button" onClick={async () => { await removeFriend(f.name); await loadFriends(); }} className="rounded-[6px] border border-red-400/40 px-1.5 py-[2px] text-[10px] text-red-200">{t("حذف", "del")}</button>
                    </span>
                  </div>
                ))}
                {chatWith && (
                  <div className="mt-1 rounded-[9px] border border-white/12 bg-black/40 p-1.5">
                    <div className="mb-1 flex items-center justify-between text-[10px] text-white/50">
                      <span>{chatWith}</span>
                      <button type="button" onClick={() => setChatWith(null)}>✕</button>
                    </div>
                    <div className="scroll-y mb-1 max-h-24 space-y-0.5">
                      {chat.map((m, i) => (
                        <div key={i} className="text-[10px]"><b className="text-cyan-300">{m.mine ? "me" : chatWith}:</b> {m.body}</div>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <input value={draft} onChange={(e) => setDraft(e.target.value)} className="flex-1 rounded-[6px] border border-white/15 bg-black/40 px-1.5 py-1 text-[11px]" />
                      <button type="button" onClick={async () => { if (!draft.trim()) return; const r = await chatSend(chatWith, draft.trim()); if (r.ok) { setDraft(""); setChat(await chatList(chatWith)); } else setMsg(r.reason || "error"); }} className="rounded-[6px] bg-cyan-500 px-2 py-1 text-[11px] font-black text-black">{t("بفرست", "send")}</button>
                    </div>
                  </div>
                )}
              </>
            )
          )}
          <div className="h-4 text-[11px] font-bold text-[#fde68a]">{msg}</div>
        </div>
      </Panel>
      <div className="pointer-events-none absolute left-2 top-2 opacity-30"><Icon name="globe" size={16} color="#38bdf8" /></div>
    </div>
  );
}
