import { Icon } from "./icons";
import { useEffect, useState } from "react";
import { Coin, Gem, Panel, PanelHead, StatTile, TabStrip } from "./common";
import { SKINS } from "./skins";
import { levelInfo, updateSave, useSave, getSave, addGems } from "./storage";
import { WEAPONS } from "./weapons";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { BUILD_TAG } from "./build";
import {
  adminGrant,
  adminPlayers,
  chatWipe,
  fetchCloudStats,
  playerKey,
  type AdminPlayerRow,
  type CloudStats,
} from "./cloud";

/** secret developer password */
const ADMIN_PASSWORD = "14051405";
const CLOUD_HOST = "xorsueznslmcmkfqizqn.supabase.co";

type Tab = "watch" | "players" | "economy" | "system";

const ago = (iso: string | null, fa: boolean) => {
  if (!iso) return fa ? "هرگز" : "never";
  const d = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(d) || d < 0) return fa ? "همین حالا" : "just now";
  const m = Math.floor(d / 60000);
  if (m < 1) return fa ? "همین حالا" : "just now";
  if (m < 60) return fa ? `${m} دقیقه پیش` : `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return fa ? `${h} ساعت پیش` : `${h}h ago`;
  const day = Math.floor(h / 24);
  return fa ? `${day} روز پیش` : `${day}d ago`;
};

/** a labelled row inside the panel */
const Row = ({ icon, color, label, children }: { icon: string; color: string; label: string; children?: React.ReactNode }) => (
  <div
    className="flex items-center gap-1.5 rounded-[10px] px-2 py-[5px]"
    style={{ background: "rgba(9,15,34,.8)", border: "1px solid rgba(126,164,255,.22)" }}
  >
    <Icon name={icon} size={12} color={color} />
    <span className="min-w-0 flex-1 truncate text-[11px] font-extrabold text-white/75">{label}</span>
    <span className="flex shrink-0 items-center gap-1">{children}</span>
  </div>
);

const Num = ({ value, onChange, w = "w-[86px]" }: { value: string; onChange: (v: string) => void; w?: string }) => (
  <input
    value={value}
    onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, "").slice(0, 10))}
    inputMode="numeric"
    dir="ltr"
    className={`${w} rounded-[8px] px-1.5 py-[3px] text-center text-[11px] font-extrabold text-white outline-none`}
    style={{ background: "rgba(4,8,18,.7)", border: "1px solid rgba(126,164,255,.3)" }}
  />
);

export default function AdminPanel({ onClose }: { onClose: () => void }) {
  const save = useSave();
  const lang = useLang();
  const fa = lang === "fa";
  const L = (en: string, per: string) => (fa ? per : en);

  const [pass, setPass] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [tab, setTab] = useState<Tab>("watch");

  /* live cloud picture */
  const [stats, setStats] = useState<CloudStats | null>(null);
  const [players, setPlayers] = useState<AdminPlayerRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [ping, setPing] = useState<number | null>(null);
  const [query, setQuery] = useState("");

  /* actions */
  const [amount, setAmount] = useState("1000");
  const [sel, setSel] = useState<AdminPlayerRow | null>(null);
  const [grantCoins, setGrantCoins] = useState("5000");
  const [grantGems, setGrantGems] = useState("0");
  const [mail, setMail] = useState("");
  const [msg, setMsg] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [wipe, setWipe] = useState(0);

  const note = (text: string) => setLog((l) => [`${new Date().toLocaleTimeString("en-GB")} · ${text}`, ...l].slice(0, 6));

  const refresh = async () => {
    setBusy(true);
    const t0 = typeof performance !== "undefined" ? performance.now() : 0;
    const [st, rows] = await Promise.all([fetchCloudStats(), adminPlayers(ADMIN_PASSWORD, 80)]);
    if (typeof performance !== "undefined") setPing(Math.round(performance.now() - t0));
    setStats(st);
    setPlayers(rows);
    setBusy(false);
    note(L(`refreshed · ${rows.length} accounts`, `بروزرسانی · ${rows.length} حساب`));
  };

  useEffect(() => {
    if (unlocked && !players) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked]);

  const tryPass = () => {
    if (pass.trim() === ADMIN_PASSWORD) {
      sfx.buy();
      setUnlocked(true);
      setWrong(false);
    } else {
      sfx.error();
      setWrong(true);
    }
  };

  const addCoinsLocal = (n: number) => {
    sfx.coin();
    updateSave({ coins: Math.max(0, Math.round(save.coins + n)) });
    note(L(`wallet ${n > 0 ? "+" : ""}${n} coins`, `کیف پول ${n > 0 ? "+" : ""}${n} سکه`));
  };

  const send = (email: string, coins: number, gems: number) => {
    if (!email.includes("@") || (!coins && !gems)) {
      sfx.error();
      setMsg(L("Enter an email and an amount", "ایمیل و مقدار را بنویس"));
      return;
    }
    setMsg(L("Sending…", "در حال ارسال…"));
    void adminGrant(ADMIN_PASSWORD, email.trim(), coins, gems).then((r) => {
      if (r.ok) {
        sfx.buy();
        setMsg(L("Sent — lands the moment the player is online", "ثبت شد — همان لحظه که بازیکن آنلاین باشد می‌نشیند"));
        note(L(`granted ${coins}c / ${gems}g to ${email}`, `واریز ${coins} سکه / ${gems} الماس به ${email}`));
        void refresh();
      } else {
        sfx.error();
        setMsg(r.reason === "no_player" ? L("No account with that email", "حسابی با این ایمیل نیست") : L("Failed", "نشد"));
      }
    });
  };

  const copy = (text: string, what: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    sfx.click();
    setMsg(L(`${what} copied`, `${what} کپی شد`));
  };

  const downloadSave = () => {
    try {
      const blob = new Blob([JSON.stringify(getSave(), null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `raven-save-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      sfx.click();
      note(L("save exported", "خروجی سیو گرفته شد"));
    } catch {
      setMsg(L("Export failed", "خروجی نشد"));
    }
  };

  const online = (players ?? []).filter((p) => p.online);
  const pending = (players ?? []).reduce((n, p) => n + (p.pending || 0), 0);
  const poolCoins = (players ?? []).reduce((n, p) => n + (p.coins || 0), 0);
  const poolGems = (players ?? []).reduce((n, p) => n + (p.gems || 0), 0);
  const filtered = (players ?? []).filter((p) => {
    const q = query.trim().toLowerCase();
    return !q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q);
  });
  const lv = levelInfo(save.xp);
  const cloudOk = stats !== null;

  return (
    <div className="absolute inset-0 z-[90] grid place-items-center p-2 anim-fade" style={{ background: "rgba(3,6,14,.86)" }}>
      <div className="pn pn-edge anim-pop flex max-h-[92vh] w-[min(820px,97vw)] flex-col overflow-hidden rounded-[15px]" style={{ borderColor: "rgba(34,211,238,.55)" }}>
        <div className="pn-head flex items-center gap-2 px-2.5 py-[6px]">
          <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-[7px]" style={{ background: "linear-gradient(180deg,#67e8f9,#0e7490)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 10px rgba(34,211,238,.55)" }}>
            <Icon name="gear" size={13} color="#04212b" />
          </span>
          <span className="font-display truncate text-[15px] text-white">{L("DEVELOPER PANEL", "پنل توسعه‌دهنده")}</span>
          <span className={`pill shrink-0 px-1.5 py-[1px] text-[9px] ${cloudOk ? "pill-green" : ""}`} style={{ color: cloudOk ? undefined : "rgba(255,255,255,.6)" }}>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: cloudOk ? "#4ade80" : "#f87171" }} />
              {cloudOk ? L("cloud", "ابر متصل") : L("offline", "آفلاین")}
            </span>
          </span>
          <span className="pill shrink-0 px-1.5 py-[1px] text-[9px] text-white/55" dir="ltr">{BUILD_TAG}</span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={onClose}
            className="pn pn-edge grid h-7 w-7 shrink-0 place-items-center rounded-[8px]"
            style={{ touchAction: "manipulation" }}
            aria-label="close"
          >
            <Icon name="cross" size={13} stroke={2.6} color="#cfe0ff" />
          </button>
        </div>

        {!unlocked ? (
          <div className="flex flex-col gap-2 p-3">
            <div className="text-center text-[12px] font-bold text-white/60">{L("Enter the developer password.", "رمز توسعه‌دهنده را وارد کن.")}</div>
            <input
              autoFocus
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") tryPass();
              }}
              type="password"
              inputMode="numeric"
              placeholder="••••••••"
              className="w-full rounded-[10px] px-3 py-2 text-center font-display tracking-[0.4em] text-white outline-none"
              style={{ background: "rgba(4,8,18,.75)", border: `1.5px solid ${wrong ? "#ef4444" : "rgba(126,164,255,.35)"}` }}
            />
            {wrong && <div className="text-center text-[11px] font-bold text-[#fca5a5]">{L("Wrong password", "رمز اشتباه است")}</div>}
            <button
              type="button"
              onClick={tryPass}
              className="cta-green w-full rounded-[10px] py-1.5 font-display text-[15px] tracking-wide text-white"
              style={{ touchAction: "manipulation" }}
            >
              {L("UNLOCK", "باز کن")}
            </button>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2 p-2">
            <TabStrip
              value={tab}
              onChange={(v) => { sfx.click(); setTab(v); }}
              options={[
                { v: "watch", label: L("Monitor", "نظارت"), icon: "chart", color: "#22d3ee" },
                { v: "players", label: L("Players", "بازیکن‌ها"), icon: "users", color: "#a78bfa" },
                { v: "economy", label: L("Economy", "اقتصاد"), icon: "coin", color: "#fbbf24" },
                { v: "system", label: L("System", "سیستم"), icon: "plug", color: "#4ade80" },
              ]}
            />

            <div className="scroll-y min-h-0 flex-1 pe-0.5">
              {/* ------------------------------ monitor ------------------------------ */}
              {tab === "watch" && (
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-4 gap-1.5">
                    <StatTile icon="users" color="#7dd3fc" value={players === null ? "…" : players.length} label={L("accounts", "حساب‌ها")} />
                    <StatTile icon="bolt" color="#4ade80" value={players === null ? "…" : online.length} label={L("online now", "آنلاین")} />
                    <StatTile icon="chart" color="#fbbf24" value={stats?.scores ?? "…"} label={L("scores", "امتیازها")} />
                    <StatTile icon="gift" color="#f472b6" value={pending} label={L("pending", "در انتظار")} />
                  </div>

                  <Panel>
                    <PanelHead
                      icon="reload"
                      color="#67e8f9"
                      title={L("live status", "وضعیت زنده")}
                      right={
                        <button
                          type="button"
                          onClick={() => void refresh()}
                          disabled={busy}
                          className="pill shrink-0 px-1.5 py-[1px] text-[9px] text-[#a5f3fc]"
                          style={{ borderColor: "rgba(34,211,238,.6)", touchAction: "manipulation", opacity: busy ? 0.5 : 1 }}
                        >
                          <span className="flex items-center gap-1"><Icon name="reload" size={9} color="#67e8f9" /> {busy ? L("loading", "در حال گرفتن") : L("refresh", "بروزرسانی")}</span>
                        </button>
                      }
                    />
                    <div className="flex flex-col gap-1 p-1.5">
                      <Row icon="clock" color="#fbbf24" label={L("last score submitted", "آخرین امتیاز ثبت‌شده")}>
                        <span className="text-[10px] font-bold text-white/55">{ago(stats?.last ?? null, fa)}</span>
                      </Row>
                      <Row icon="plug" color="#67e8f9" label={L("response time", "زمان پاسخ")}>
                        <span className="text-[10px] font-black text-[#a5f3fc]" dir="ltr">{ping === null ? "—" : `${ping} ms`}</span>
                      </Row>
                      <Row icon="coin" color="#ffd34d" label={L("coins in circulation", "سکه‌های در گردش")}>
                        <span className="text-[10px] font-black text-[#ffe9a8]" dir="ltr">{poolCoins.toLocaleString("en-US")}</span>
                      </Row>
                      <Row icon="gem" color="#c4b5fd" label={L("gems in circulation", "الماس‌های در گردش")}>
                        <span className="text-[10px] font-black text-[#ddd6fe]" dir="ltr">{poolGems.toLocaleString("en-US")}</span>
                      </Row>
                    </div>
                  </Panel>

                  <Panel>
                    <PanelHead icon="user" color="#4ade80" title={L("this device", "این دستگاه")} right={<span className="pill pill-gold shrink-0 px-1.5 py-[1px] text-[9px]">{L("LV", "سطح")} {lv.level}</span>} />
                    <div className="grid grid-cols-3 gap-1 p-1.5">
                      {[
                        { icon: "coin", c: "#ffd34d", v: save.coins.toLocaleString("en-US"), l: L("coins", "سکه") },
                        { icon: "gem", c: "#c4b5fd", v: save.gems.toLocaleString("en-US"), l: L("gems", "الماس") },
                        { icon: "shirt", c: "#7dd3fc", v: `${save.unlocked.length}/${SKINS.length}`, l: L("skins", "اسکین") },
                        { icon: "sniper", c: "#fbbf24", v: `${save.weapons.length}/${WEAPONS.length}`, l: L("weapons", "سلاح") },
                        { icon: "target", c: "#f472b6", v: save.stats.kills, l: L("kills", "کشته") },
                        { icon: "skull", c: "#f87171", v: save.stats.deaths, l: L("deaths", "مرگ") },
                      ].map((s) => (
                        <div key={s.l} className="flex items-center gap-1 rounded-[8px] px-1.5 py-[3px]" style={{ background: "rgba(9,15,34,.7)", border: "1px solid rgba(126,164,255,.16)" }}>
                          <Icon name={s.icon} size={11} color={s.c} />
                          <span className="min-w-0 flex-1 truncate text-[10px] font-black text-white" dir="ltr">{s.v}</span>
                          <span className="shrink-0 text-[8px] font-bold text-white/40">{s.l}</span>
                        </div>
                      ))}
                    </div>
                  </Panel>

                  <Panel>
                    <PanelHead icon="bolt" color="#4ade80" title={L("players online", "بازیکن‌های آنلاین")} right={<span className="pill pill-green shrink-0 px-1.5 py-[1px] text-[9px]" dir="ltr">{online.length}</span>} />
                    <div className="flex flex-col gap-1 p-1.5">
                      {online.length === 0 && <div className="py-2 text-center text-[10px] font-bold text-white/40">{L("nobody is in the game right now", "الان کسی در بازی نیست")}</div>}
                      {online.slice(0, 6).map((p) => (
                        <div key={p.email} className="flex items-center gap-1.5 rounded-[8px] px-1.5 py-[3px]" style={{ background: "rgba(9,15,34,.7)" }}>
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#4ade80]" style={{ boxShadow: "0 0 6px #4ade80" }} />
                          <span className="min-w-0 flex-1 truncate text-[10px] font-extrabold text-white">{p.name}</span>
                          <span className="shrink-0 text-[9px] font-bold text-white/40">{ago(p.last_seen, fa)}</span>
                        </div>
                      ))}
                    </div>
                  </Panel>
                </div>
              )}

              {/* ------------------------------ players ------------------------------ */}
              {tab === "players" && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="flex min-w-0 flex-1 items-center gap-1 rounded-[9px] px-2 py-1" style={{ background: "rgba(4,8,18,.7)", border: "1px solid rgba(126,164,255,.28)" }}>
                      <Icon name="search" size={12} color="rgba(255,255,255,.45)" />
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={L("search name or email", "جست‌وجوی نام یا ایمیل")}
                        className="min-w-0 flex-1 bg-transparent text-[11px] font-bold text-white outline-none placeholder:text-white/30"
                      />
                    </span>
                    <button
                      type="button"
                      onClick={() => void refresh()}
                      disabled={busy}
                      className="pill shrink-0 px-2 py-[3px] text-[9px] text-[#a5f3fc]"
                      style={{ borderColor: "rgba(34,211,238,.6)", touchAction: "manipulation", opacity: busy ? 0.5 : 1 }}
                    >
                      <span className="flex items-center gap-1"><Icon name="reload" size={9} color="#67e8f9" /> {busy ? L("loading", "…") : L("refresh", "بروزرسانی")}</span>
                    </button>
                  </div>

                  <Panel className="min-h-0">
                    <PanelHead icon="users" color="#a78bfa" title={L("accounts", "حساب‌ها")} right={<span className="pill shrink-0 px-1.5 py-[1px] text-[9px] text-white/70" dir="ltr">{filtered.length}</span>} />
                    <div className="scroll-y flex flex-col gap-1 p-1.5" style={{ maxHeight: "34vh" }}>
                      {players === null && <div className="py-3 text-center text-[10px] font-bold text-white/40">{L("loading…", "در حال گرفتن…")}</div>}
                      {players !== null && filtered.length === 0 && <div className="py-3 text-center text-[10px] font-bold text-white/40">{L("no match", "موردی پیدا نشد")}</div>}
                      {filtered.map((p) => {
                        const on = sel?.email === p.email;
                        return (
                          <button
                            key={p.email}
                            type="button"
                            onClick={() => { sfx.click(); setSel(p); setMail(p.email); setTab("economy"); }}
                            className="flex items-center gap-1.5 rounded-[9px] px-1.5 py-[4px] text-start"
                            style={{
                              background: on ? "rgba(34,211,238,.16)" : "rgba(9,15,34,.72)",
                              border: `1px solid ${on ? "rgba(34,211,238,.6)" : "rgba(126,164,255,.16)"}`,
                              touchAction: "manipulation",
                            }}
                          >
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: p.online ? "#4ade80" : "#64748b", boxShadow: p.online ? "0 0 6px #4ade80" : undefined }} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[11px] font-extrabold text-white">{p.name}</span>
                              <span className="block truncate text-[9px] font-bold text-white/40" dir="ltr">{p.email}</span>
                            </span>
                            <span className="shrink-0 text-end">
                              <span className="block text-[9px] font-black text-[#ffe9a8]" dir="ltr">{p.coins.toLocaleString("en-US")}</span>
                              <span className="block text-[8px] font-bold text-white/35">{ago(p.last_seen, fa)}</span>
                            </span>
                            {p.pending > 0 && <span className="shrink-0 rounded bg-[#f59e0b]/25 px-1 text-[8px] font-black text-[#fde68a]">{p.pending}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </Panel>
                </div>
              )}

              {/* ------------------------------ economy ------------------------------ */}
              {tab === "economy" && (
                <div className="flex flex-col gap-2">
                  <Panel>
                    <PanelHead icon="user" color="#4ade80" title={sel ? sel.name : L("credit an account", "واریز به حساب")} right={sel ? <span className="pill pill-green shrink-0 px-1.5 py-[1px] text-[9px]">{sel.online ? L("online", "آنلاین") : L("offline", "آفلاین")}</span> : undefined} />
                    <div className="flex flex-col gap-1 p-1.5">
                      <input
                        value={mail}
                        onChange={(e) => setMail(e.target.value)}
                        placeholder="player@mail.com"
                        autoCapitalize="none"
                        inputMode="email"
                        dir="ltr"
                        className="w-full rounded-[8px] px-2 py-1 text-[11px] font-bold text-white outline-none"
                        style={{ background: "rgba(4,8,18,.7)", border: "1px solid rgba(126,164,255,.3)" }}
                      />
                      <div className="flex items-center gap-1">
                        <span className="flex flex-1 items-center gap-1 rounded-[8px] px-1.5" style={{ background: "rgba(4,8,18,.7)" }}>
                          <Coin size={12} />
                          <Num value={grantCoins} onChange={setGrantCoins} w="w-full" />
                        </span>
                        <span className="flex flex-1 items-center gap-1 rounded-[8px] px-1.5" style={{ background: "rgba(4,8,18,.7)" }}>
                          <Gem size={12} />
                          <Num value={grantGems} onChange={setGrantGems} w="w-full" />
                        </span>
                        <button
                          type="button"
                          onClick={() => send(mail, Number(grantCoins) || 0, Number(grantGems) || 0)}
                          className="cta-green shrink-0 rounded-[9px] px-2.5 py-1 text-[11px] font-black text-white"
                          style={{ touchAction: "manipulation" }}
                        >
                          {L("SEND", "بفرست")}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {[1000, 10000, 100000, 1000000].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => { setGrantCoins(String(n)); setGrantGems("0"); }}
                            className="pill px-1.5 py-[2px] text-[9px] text-[#ffe9a8]"
                            style={{ borderColor: "rgba(245,197,66,.5)", touchAction: "manipulation" }}
                          >
                            {L(`${n / 1000}k coins`, `${n / 1000} هزار سکه`)}
                          </button>
                        ))}
                        {[10, 100, 1000].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => { setGrantGems(String(n)); setGrantCoins("0"); }}
                            className="pill px-1.5 py-[2px] text-[9px] text-[#ddd6fe]"
                            style={{ borderColor: "rgba(167,139,250,.5)", touchAction: "manipulation" }}
                          >
                            {L(`${n} gems`, `${n} الماس`)}
                          </button>
                        ))}
                      </div>
                      <div className="text-[8px] font-bold text-white/35">{L("server caps: 1,000,000,000 coins · 100,000,000 gems", "سقف سرور: ۱ میلیارد سکه · ۱۰۰ میلیون الماس")}</div>
                    </div>
                  </Panel>

                  <Panel>
                    <PanelHead icon="coin" color="#ffd34d" title={L("this device wallet", "کیف پول این دستگاه")} right={<span className="pill pill-gold shrink-0 px-1.5 py-[1px] text-[9px]" dir="ltr">{save.coins.toLocaleString("en-US")}</span>} />
                    <div className="flex flex-col gap-1 p-1.5">
                      <div className="grid grid-cols-4 gap-1">
                        {[-1000, -100, 100, 1000].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => addCoinsLocal(n)}
                            className="rounded-[8px] py-[3px] text-[10px] font-black"
                            style={{
                              touchAction: "manipulation",
                              background: n > 0 ? "linear-gradient(180deg,#4ade80,#15803d)" : "linear-gradient(180deg,#f87171,#b91c1c)",
                              boxShadow: "inset 0 1px 0 rgba(255,255,255,.45)",
                            }}
                          >
                            {n > 0 ? `+${n}` : n}
                          </button>
                        ))}
                      </div>
                      <Row icon="coin" color="#ffd34d" label={L("set coins", "تنظیم سکه")}>
                        <Num value={amount} onChange={setAmount} />
                        <button
                          type="button"
                          onClick={() => { updateSave({ coins: Number(amount) || 0 }); sfx.coin(); note(L(`coins set to ${amount}`, `سکه روی ${amount} تنظیم شد`)); }}
                          className="pill px-1.5 py-[2px] text-[9px] text-[#a5f3fc]"
                          style={{ borderColor: "rgba(34,211,238,.55)", touchAction: "manipulation" }}
                        >
                          SET
                        </button>
                      </Row>
                      <Row icon="gem" color="#c4b5fd" label={L("gems (device)", "الماس (دستگاه)")}>
                        <span className="text-[10px] font-black text-[#ddd6fe]" dir="ltr">{save.gems.toLocaleString("en-US")}</span>
                        <button type="button" onClick={() => { sfx.coin(); addGems(50); }} className="pill px-1.5 py-[2px] text-[9px] text-[#ddd6fe]" style={{ borderColor: "rgba(167,139,250,.55)", touchAction: "manipulation" }}>+50</button>
                      </Row>
                      <Row icon="bolt" color="#a78bfa" label={L("experience", "تجربه")}>
                        <span className="text-[10px] font-bold text-[#c4b5fd]" dir="ltr">{save.xp} XP</span>
                        <button type="button" onClick={() => updateSave({ xp: save.xp + 500 })} className="pill px-1.5 py-[2px] text-[9px] text-[#c4b5fd]" style={{ borderColor: "rgba(167,139,250,.55)", touchAction: "manipulation" }}>+500</button>
                      </Row>
                      <Row icon="shirt" color="#4ade80" label={L("all skins & weapons", "همه اسکین‌ها و سلاح‌ها")}>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.buy();
                            updateSave({ unlocked: SKINS.map((s) => s.id), weapons: WEAPONS.map((w) => w.id) });
                            note(L("unlocked everything", "همه چیز باز شد"));
                          }}
                          className="cta-green rounded-[8px] px-2 py-[2px] text-[9px] font-black text-white"
                          style={{ touchAction: "manipulation" }}
                        >
                          {L("UNLOCK ALL", "همه را باز کن")}
                        </button>
                      </Row>
                    </div>
                  </Panel>
                </div>
              )}

              {/* ------------------------------ system ------------------------------ */}
              {tab === "system" && (
                <div className="flex flex-col gap-2">
                  <Panel>
                    <PanelHead icon="plug" color="#4ade80" title={L("diagnostics", "عیب‌یابی")} right={<span className={`pill shrink-0 px-1.5 py-[1px] text-[9px] ${cloudOk ? "pill-green" : ""}`} style={{ color: cloudOk ? undefined : "rgba(255,255,255,.6)" }}>{cloudOk ? L("online", "متصل") : L("offline", "قطع")}</span>} />
                    <div className="flex flex-col gap-1 p-1.5">
                      <Row icon="gear" color="#9fc0ff" label={L("build", "نسخه")}>
                        <span className="text-[10px] font-black text-white/70" dir="ltr">{BUILD_TAG}</span>
                      </Row>
                      <Row icon="globe" color="#67e8f9" label={L("server", "سرور")}>
                        <span className="truncate text-[9px] font-bold text-white/50" dir="ltr">{CLOUD_HOST}</span>
                      </Row>
                      <Row icon="clock" color="#fbbf24" label={L("round trip", "رفت و برگشت")}>
                        <span className="text-[10px] font-black text-[#a5f3fc]" dir="ltr">{ping === null ? "—" : `${ping} ms`}</span>
                      </Row>
                      <Row icon="chart" color="#a78bfa" label={L("board rows", "ردیف‌های لیدربورد")}>
                        <span className="text-[10px] font-black text-[#ddd6fe]" dir="ltr">{stats?.scores ?? "—"}</span>
                      </Row>
                      <Row icon="link" color="#7dd3fc" label={L("device id", "شناسه دستگاه")}>
                        <button
                          type="button"
                          onClick={() => copy(playerKey(), L("device id", "شناسه دستگاه"))}
                          className="pill px-1.5 py-[2px] text-[9px] text-[#a5f3fc]"
                          style={{ borderColor: "rgba(34,211,238,.55)", touchAction: "manipulation" }}
                        >
                          {L("copy", "کپی")}
                        </button>
                      </Row>
                      <button
                        type="button"
                        onClick={() => void refresh()}
                        disabled={busy}
                        className="mt-1 w-full rounded-[9px] py-[5px] text-[11px] font-black text-white"
                        style={{ background: "linear-gradient(180deg,#22b8d8,#0b4f63)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.4)", opacity: busy ? 0.6 : 1, touchAction: "manipulation" }}
                      >
                        {busy ? L("testing…", "در حال تست…") : L("RUN CONNECTION TEST", "تست اتصال")}
                      </button>
                    </div>
                  </Panel>

                  <Panel>
                    <PanelHead icon="package" color="#fbbf24" title={L("data", "داده‌ها")} />
                    <div className="flex flex-col gap-1 p-1.5">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => copy(JSON.stringify(getSave(), null, 2), L("save", "سیو"))}
                          className="pill flex-1 px-1.5 py-[4px] text-[10px] font-black text-[#bfe4ff]"
                          style={{ borderColor: "rgba(56,189,248,.55)", touchAction: "manipulation" }}
                        >
                          <span className="flex items-center justify-center gap-1"><Icon name="link" size={10} color="#7dd3fc" /> {L("copy save", "کپی سیو")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={downloadSave}
                          className="pill flex-1 px-1.5 py-[4px] text-[10px] font-black text-[#bbf7d0]"
                          style={{ borderColor: "rgba(74,222,128,.55)", touchAction: "manipulation" }}
                        >
                          <span className="flex items-center justify-center gap-1"><Icon name="down" size={10} color="#86efac" /> {L("export json", "خروجی JSON")}</span>
                        </button>
                      </div>

                      <Row icon="chat" color="#f472b6" label={L("wipe friend chats", "پاک‌سازی چت دوستان")}>
                        <button
                          type="button"
                          onClick={() => {
                            if (wipe === 0) { setWipe(1); return; }
                            void chatWipe().then(() => {
                              sfx.buy();
                              note(L("friend chats wiped", "چت دوستان پاک شد"));
                              setMsg(L("All friend messages are gone", "همه پیام‌های دوستان پاک شد"));
                              setWipe(0);
                            });
                          }}
                          className="pill px-1.5 py-[2px] text-[9px] font-black text-[#fbcfe8]"
                          style={{ borderColor: "rgba(244,114,182,.6)", touchAction: "manipulation" }}
                        >
                          {wipe ? L("tap again", "دوباره بزن") : L("wipe", "پاک کن")}
                        </button>
                      </Row>

                      <Row icon="warn" color="#f87171" label={L("reset this device", "ریست این دستگاه")}>
                        <button
                          type="button"
                          onClick={() => {
                            localStorage.removeItem("blockstrike.save.v1");
                            location.reload();
                          }}
                          className="rounded-[8px] px-1.5 py-[2px] text-[9px] font-black text-white"
                          style={{ background: "linear-gradient(180deg,#f87171,#b91c1c)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.35)", touchAction: "manipulation" }}
                        >
                          {L("RESET", "ریست")}
                        </button>
                      </Row>
                    </div>
                  </Panel>
                </div>
              )}

              {msg && (
                <div className="mt-1.5 rounded-[9px] px-2 py-1 text-center text-[10px] font-bold text-[#a5f3fc]" style={{ background: "rgba(34,211,238,.1)", border: "1px solid rgba(34,211,238,.3)" }}>
                  {msg}
                </div>
              )}

              <Panel className="mt-1.5">
                <PanelHead icon="list" color="#9fc0ff" title={L("activity log", "گزارش فعالیت")} right={<span className="pill shrink-0 px-1.5 py-[1px] text-[9px] text-white/60" dir="ltr">{log.length}</span>} />
                <div className="flex flex-col gap-[2px] p-1.5">
                  {log.length === 0 && <div className="py-1 text-center text-[9px] font-bold text-white/30">{L("nothing yet", "هنوز چیزی نیست")}</div>}
                  {log.map((line, i) => (
                    <div key={`${line}-${i}`} className="truncate text-[9px] font-bold text-white/45" dir="ltr">{line}</div>
                  ))}
                </div>
              </Panel>
            </div>

            <div className="shrink-0 text-center text-[9px] font-bold text-white/30">
              {L("Keep this panel private.", "این پنل را مخفی نگه دار.")}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
