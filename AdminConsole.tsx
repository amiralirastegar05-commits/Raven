import { Icon } from "./icons";
import { useEffect, useState } from "react";
import { Panel, PanelHead, TabStrip } from "./common";
import { SKINS } from "./skins";
import { WEAPONS } from "./weapons";
import { MODES, getMode } from "./modes";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { BUILD_TAG } from "./build";
import {
  rootBoard,
  rootBoardAdd,
  rootBoardClear,
  rootBoardDelete,
  rootBoardSet,
  rootLog,
  rootSearch,
  rootUpdate,
  type BoardPeriod,
  type RootLogRow,
  type RootPlayerRow,
  type RootScoreRow,
} from "./cloud";

/** the second, deeper key — never the same as the developer panel */
const ROOT_CODE = "14051984";

type Tab = "users" | "board" | "log";

const PERIODS: BoardPeriod[] = ["day", "week", "month", "year", "all"];

const num = (v: string) => Math.max(0, Math.round(Number(v.replace(/[^0-9]/g, "")) || 0));

const Input = ({ value, onChange, placeholder, w = "w-full", dir = "ltr" }: { value: string; onChange: (v: string) => void; placeholder?: string; w?: string; dir?: "ltr" | "rtl" }) => (
  <input
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    dir={dir}
    className={`${w} min-w-0 rounded-[8px] px-1.5 py-[4px] text-[11px] font-extrabold text-white outline-none`}
    style={{ background: "rgba(4,8,18,.72)", border: "1px solid rgba(126,164,255,.3)" }}
  />
);

const Btn = ({ children, onClick, tone = "cyan", disabled }: { children: React.ReactNode; onClick: () => void; tone?: "cyan" | "green" | "red" | "gold" | "violet"; disabled?: boolean }) => {
  const bg =
    tone === "green"
      ? "linear-gradient(180deg,#4ade80,#15803d)"
      : tone === "red"
        ? "linear-gradient(180deg,#f87171,#b91c1c)"
        : tone === "gold"
          ? "linear-gradient(180deg,#ffd766,#b96a04)"
          : tone === "violet"
            ? "linear-gradient(180deg,#a78bfa,#6d28d9)"
            : "linear-gradient(180deg,#22b8d8,#0b4f63)";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="shrink-0 rounded-[8px] px-2 py-[3px] text-[10px] font-black text-white"
      style={{ background: bg, boxShadow: "inset 0 1px 0 rgba(255,255,255,.42)", opacity: disabled ? 0.45 : 1, touchAction: "manipulation" }}
    >
      {children}
    </button>
  );
};

export default function AdminConsole({ onClose }: { onClose: () => void }) {
  const fa = useLang() === "fa";
  const L = (en: string, per: string) => (fa ? per : en);

  const [pass, setPass] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [tab, setTab] = useState<Tab>("users");

  const [q, setQ] = useState("");
  const [rows, setRows] = useState<RootPlayerRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<RootPlayerRow | null>(null);

  const [eName, setEName] = useState("");
  const [eMail, setEMail] = useState("");
  const [eCreator, setECreator] = useState(false);
  const [eCoins, setECoins] = useState("");
  const [eGems, setEGems] = useState("");
  const [eXp, setEXp] = useState("");

  const [mode, setMode] = useState<string>("ffa");
  const [period, setPeriod] = useState<BoardPeriod>("all");
  const [scores, setScores] = useState<RootScoreRow[] | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [editVal, setEditVal] = useState("");
  const [injectName, setInjectName] = useState("");
  const [injectVal, setInjectVal] = useState("");
  const [clearArm, setClearArm] = useState(0);

  const [logRows, setLogRows] = useState<RootLogRow[]>([]);
  const [msg, setMsg] = useState("");

  const say = (text: string) => setMsg(text);

  const loadUsers = async (text = q) => {
    setBusy(true);
    const list = await rootSearch(ROOT_CODE, text, 80);
    setRows(list);
    setBusy(false);
  };

  const loadBoard = async (m = mode, p = period) => {
    setBusy(true);
    const list = await rootBoard(ROOT_CODE, m, p, 80);
    setScores(list);
    setBusy(false);
  };

  const loadLog = async () => setLogRows(await rootLog(ROOT_CODE, 60));

  useEffect(() => {
    if (!unlocked) return;
    void loadUsers("");
    void loadBoard("ffa", "all");
    void loadLog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked]);

  const pick = (p: RootPlayerRow) => {
    sfx.click();
    setSel(p);
    setEName(p.name || "");
    setEMail(p.email || "");
    setECreator(!!p.creator);
    setECoins(String(p.coins ?? 0));
    setEGems(String(p.gems ?? 0));
    setEXp(String(p.xp ?? 0));
    say("");
  };

  const save = async (extra?: Record<string, unknown>) => {
    if (!sel) return;
    const data: Record<string, unknown> = {
      coins: num(eCoins),
      gems: num(eGems),
      xp: num(eXp),
      rootStamp: Date.now(),
      ...(extra || {}),
    };
    const res = await rootUpdate(ROOT_CODE, sel.pkey, {
      name: eName.trim() || null,
      email: eMail.trim() || null,
      creator: eCreator,
      data,
    });
    if (res.ok) {
      sfx.buy();
      say(L("saved — the player picks it up on the next sync", "ذخیره شد — بازیکن با اولین همگام‌سازی می‌گیرد"));
      await loadUsers(q);
      await loadLog();
    } else {
      sfx.error();
      say(L("failed", "نشد"));
    }
  };

  return (
    <div className="absolute inset-0 z-[92] grid place-items-center p-2 anim-fade" style={{ background: "rgba(2,4,10,.9)" }}>
      <div className="pn pn-edge anim-pop flex max-h-[93vh] w-[min(880px,97vw)] flex-col overflow-hidden rounded-[15px]" style={{ borderColor: "rgba(167,139,250,.65)" }}>
        <div className="pn-head flex items-center gap-2 px-2.5 py-[6px]">
          <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-[7px]" style={{ background: "linear-gradient(180deg,#c4b5fd,#6d28d9)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 12px rgba(139,92,246,.7)" }}>
            <Icon name="lock" size={12} color="#150a2a" />
          </span>
          <span className="font-display truncate text-[15px] text-white">{L("SENIOR CONSOLE", "کنسول ارشد")}</span>
          <span className="pill shrink-0 px-1.5 py-[1px] text-[9px] text-[#ddd6fe]" dir="ltr">{BUILD_TAG}</span>
          <span className="flex-1" />
          <button type="button" onClick={onClose} className="pn pn-edge grid h-7 w-7 shrink-0 place-items-center rounded-[8px]" style={{ touchAction: "manipulation" }} aria-label="close">
            <Icon name="cross" size={13} stroke={2.6} color="#cfe0ff" />
          </button>
        </div>

        {!unlocked ? (
          <div className="flex flex-col gap-2 p-3">
            <div className="text-center text-[12px] font-bold text-white/60">{L("Second key — this is not the developer password.", "کلید دوم — این رمز پنل توسعه‌دهنده نیست.")}</div>
            <input
              autoFocus
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                if (pass.trim() === ROOT_CODE) {
                  sfx.buy();
                  setUnlocked(true);
                } else {
                  sfx.error();
                  setWrong(true);
                }
              }}
              type="password"
              inputMode="numeric"
              placeholder="••••••••"
              className="w-full rounded-[10px] px-3 py-2 text-center font-display tracking-[0.4em] text-white outline-none"
              style={{ background: "rgba(4,8,18,.78)", border: `1.5px solid ${wrong ? "#ef4444" : "rgba(167,139,250,.4)"}` }}
            />
            {wrong && <div className="text-center text-[11px] font-bold text-[#fca5a5]">{L("Wrong key", "کلید اشتباه")}</div>}
            <button
              type="button"
              onClick={() => {
                if (pass.trim() === ROOT_CODE) {
                  sfx.buy();
                  setUnlocked(true);
                } else {
                  sfx.error();
                  setWrong(true);
                }
              }}
              className="w-full rounded-[10px] py-1.5 font-display text-[15px] tracking-wide text-white"
              style={{ background: "linear-gradient(180deg,#a78bfa,#5b21b6)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.45)", touchAction: "manipulation" }}
            >
              {L("UNLOCK", "باز کن")}
            </button>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2 p-2">
            <TabStrip
              value={tab}
              onChange={(v) => {
                sfx.click();
                setTab(v);
                if (v === "log") void loadLog();
              }}
              options={[
                { v: "users", label: L("Accounts", "حساب‌ها"), icon: "users", color: "#a78bfa" },
                { v: "board", label: L("Ranking", "رتبه‌بندی"), icon: "trophy", color: "#fbbf24" },
                { v: "log", label: L("Audit", "گزارش"), icon: "list", color: "#22d3ee" },
              ]}
            />

            <div className="scroll-y min-h-0 flex-1 pe-0.5">
              {/* ------------------------------ accounts ------------------------------ */}
              {tab === "users" && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="flex min-w-0 flex-1 items-center gap-1 rounded-[9px] px-2 py-1" style={{ background: "rgba(4,8,18,.72)", border: "1px solid rgba(126,164,255,.28)" }}>
                      <Icon name="search" size={12} color="rgba(255,255,255,.45)" />
                      <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void loadUsers(q);
                        }}
                        placeholder={L("name, email or device key", "نام، ایمیل یا شناسهٔ دستگاه")}
                        className="min-w-0 flex-1 bg-transparent text-[11px] font-bold text-white outline-none placeholder:text-white/30"
                      />
                    </span>
                    <Btn onClick={() => void loadUsers(q)} tone="cyan">{busy ? "…" : L("search", "جست‌وجو")}</Btn>
                  </div>

                  <Panel>
                    <PanelHead
                      icon="users"
                      color="#a78bfa"
                      title={L("accounts", "حساب‌ها")}
                      right={<span className="pill shrink-0 px-1.5 py-[1px] text-[9px] text-white/70" dir="ltr">{rows?.length ?? 0}</span>}
                    />
                    <div className="scroll-y flex flex-col gap-1 p-1.5" style={{ maxHeight: "28vh" }}>
                      {rows === null && <div className="py-3 text-center text-[10px] font-bold text-white/40">{L("loading…", "در حال گرفتن…")}</div>}
                      {rows !== null && rows.length === 0 && <div className="py-3 text-center text-[10px] font-bold text-white/40">{L("no match", "موردی نیست")}</div>}
                      {(rows ?? []).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => pick(p)}
                          className="flex items-center gap-1.5 rounded-[9px] px-1.5 py-[4px] text-start"
                          style={{
                            background: sel?.id === p.id ? "rgba(167,139,250,.18)" : "rgba(9,15,34,.72)",
                            border: `1px solid ${sel?.id === p.id ? "rgba(167,139,250,.65)" : "rgba(126,164,255,.16)"}`,
                            touchAction: "manipulation",
                          }}
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: p.online ? "#4ade80" : "#64748b", boxShadow: p.online ? "0 0 6px #4ade80" : undefined }} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1">
                              <span className="truncate text-[11px] font-extrabold text-white">{p.name}</span>
                              {p.creator && <span className="shrink-0 rounded bg-[#a78bfa]/30 px-1 text-[7px] font-black text-[#e9d5ff]">CR</span>}
                            </span>
                            <span className="block truncate text-[9px] font-bold text-white/40" dir="ltr">{p.email || p.pkey.slice(0, 22)}</span>
                          </span>
                          <span className="shrink-0 text-end">
                            <span className="block text-[9px] font-black text-[#ffe9a8]" dir="ltr">{p.coins.toLocaleString("en-US")}</span>
                            <span className="block text-[8px] font-bold text-[#ddd6fe]" dir="ltr">{p.gems.toLocaleString("en-US")} ◆</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </Panel>

                  {sel && (
                    <Panel style={{ borderColor: "rgba(167,139,250,.45)" }}>
                      <PanelHead icon="user" color="#a78bfa" title={sel.name} right={<span className="pill shrink-0 px-1.5 py-[1px] text-[9px] text-white/60" dir="ltr">{sel.matches} M · {sel.skins} S · {sel.weapons} W</span>} />
                      <div className="flex flex-col gap-1 p-1.5">
                        <div className="grid grid-cols-2 gap-1">
                          <div className="flex items-center gap-1">
                            <span className="shrink-0 text-[9px] font-bold text-white/45">{L("name", "نام")}</span>
                            <Input value={eName} onChange={setEName} />
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="shrink-0 text-[9px] font-bold text-white/45">{L("email", "ایمیل")}</span>
                            <Input value={eMail} onChange={setEMail} />
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          <div className="flex items-center gap-1">
                            <Icon name="coin" size={11} color="#ffd34d" />
                            <Input value={eCoins} onChange={(v) => setECoins(v.replace(/[^0-9]/g, ""))} />
                          </div>
                          <div className="flex items-center gap-1">
                            <Icon name="gem" size={11} color="#c4b5fd" />
                            <Input value={eGems} onChange={(v) => setEGems(v.replace(/[^0-9]/g, ""))} />
                          </div>
                          <div className="flex items-center gap-1">
                            <Icon name="bolt" size={11} color="#7dd3fc" />
                            <Input value={eXp} onChange={(v) => setEXp(v.replace(/[^0-9]/g, ""))} />
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => { setECreator((v) => !v); sfx.click(); }}
                            className={`flex items-center gap-1 rounded-[8px] px-2 py-[3px] text-[10px] font-black ${eCreator ? "pill pill-violet" : "pill"}`}
                            style={{ touchAction: "manipulation", color: eCreator ? undefined : "rgba(255,255,255,.5)" }}
                          >
                            <Icon name="crown" size={10} color={eCreator ? "#ddd6fe" : "rgba(255,255,255,.5)"} /> {L("creator", "سازنده")}
                          </button>
                          <span className="flex-1" />
                          <Btn tone="green" onClick={() => void save()}>{L("SAVE", "ذخیره")}</Btn>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <Btn tone="violet" onClick={() => void save({ unlocked: SKINS.map((s) => s.id) })}>{L("all skins", "همه اسکین‌ها")}</Btn>
                          <Btn tone="gold" onClick={() => void save({ weapons: WEAPONS.map((w) => w.id) })}>{L("all weapons", "همه سلاح‌ها")}</Btn>
                          <Btn
                            tone="cyan"
                            onClick={() => void save({ stats: { kills: 0, deaths: 0, matches: 0, wins: 0, bestStreak: 0, headshots: 0 }, records: {} })}
                          >
                            {L("reset stats", "ریست آمار")}
                          </Btn>
                          <Btn
                            tone="red"
                            onClick={() => {
                              setECoins("0");
                              setEGems("0");
                              setEXp("0");
                              void save({ coins: 0, gems: 0, xp: 0 });
                            }}
                          >
                            {L("zero wallet", "خالی کردن کیف")}
                          </Btn>
                        </div>
                        <div className="text-[8px] font-bold text-white/30" dir="ltr">{sel.pkey}</div>
                      </div>
                    </Panel>
                  )}
                </div>
              )}

              {/* ------------------------------ ranking ------------------------------ */}
              {tab === "board" && (
                <div className="flex flex-col gap-2">
                  <div className="scroll-x flex gap-1 pb-1">
                    {MODES.map((m) => {
                      const on = m.id === mode;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => { sfx.click(); setMode(m.id); void loadBoard(m.id, period); }}
                          className="card-lift flex shrink-0 items-center gap-1 rounded-[9px] px-[7px] py-[4px] text-[10px] font-black"
                          style={{
                            touchAction: "manipulation",
                            border: `1px solid ${on ? "transparent" : "rgba(126,164,255,.24)"}`,
                            background: on ? `linear-gradient(180deg, ${m.color}, ${m.color}bb)` : "linear-gradient(180deg, rgba(24,34,68,.9), rgba(8,12,26,.94))",
                            color: on ? "#08101f" : "rgba(255,255,255,.68)",
                          }}
                        >
                          <Icon name={m.icon} size={12} color={on ? "#08101f" : m.color} />
                          {fa ? m.fa : m.name}
                        </button>
                      );
                    })}
                  </div>

                  <TabStrip
                    value={period}
                    onChange={(p) => { setPeriod(p); void loadBoard(mode, p); }}
                    options={PERIODS.map((p) => ({ v: p, label: L({ day: "Today", week: "Week", month: "Month", year: "Year", all: "All" }[p], { day: "امروز", week: "هفته", month: "ماه", year: "سال", all: "کل" }[p]) }))}
                  />

                  <Panel>
                    <PanelHead
                      icon="trophy"
                      color="#fbbf24"
                      title={`${fa ? getMode(mode)?.fa ?? mode : getMode(mode)?.name ?? mode} · ${period}`}
                      right={
                        <span className="flex items-center gap-1">
                          <Btn tone="cyan" onClick={() => void loadBoard(mode, period)}>{busy ? "…" : L("refresh", "بروزرسانی")}</Btn>
                          <Btn
                            tone="red"
                            onClick={async () => {
                              if (clearArm === 0) { setClearArm(1); return; }
                              const n = await rootBoardClear(ROOT_CODE, mode);
                              sfx.buy();
                              setClearArm(0);
                              say(L(`${n} rows deleted from ${mode}`, `${n} ردیف از ${mode} پاک شد`));
                              await loadBoard(mode, period);
                              await loadLog();
                            }}
                          >
                            {clearArm ? L("sure?", "مطمئنی؟") : L("clear", "پاک‌سازی")}
                          </Btn>
                        </span>
                      }
                    />
                    <div className="scroll-y flex flex-col gap-1 p-1.5" style={{ maxHeight: "34vh" }}>
                      {scores === null && <div className="py-3 text-center text-[10px] font-bold text-white/40">{L("loading…", "در حال گرفتن…")}</div>}
                      {scores !== null && scores.length === 0 && <div className="py-3 text-center text-[10px] font-bold text-white/40">{L("this board is empty", "این بورد خالی است")}</div>}
                      {(scores ?? []).map((s, i) => (
                        <div key={s.id} className="flex items-center gap-1 rounded-[9px] px-1.5 py-[3px]" style={{ background: "rgba(9,15,34,.72)", border: "1px solid rgba(126,164,255,.16)" }}>
                          <span className="w-4 shrink-0 text-center text-[9px] font-black text-white/40" dir="ltr">{i + 1}</span>
                          <span className="min-w-0 flex-1 truncate text-[10px] font-extrabold text-white">{s.name}</span>
                          {editId === s.id ? (
                            <>
                              <Input value={editVal} onChange={(v) => setEditVal(v.replace(/[^0-9.]/g, ""))} w="w-[64px]" />
                              <Btn
                                tone="green"
                                onClick={async () => {
                                  const ok = await rootBoardSet(ROOT_CODE, s.id, { value: Number(editVal) || 0 });
                                  if (ok) {
                                    sfx.buy();
                                    say(L("row updated", "ردیف بروز شد"));
                                    setEditId(null);
                                    await loadBoard(mode, period);
                                    await loadLog();
                                  } else {
                                    sfx.error();
                                    say(L("failed", "نشد"));
                                  }
                                }}
                              >
                                ✓
                              </Btn>
                              <Btn tone="cyan" onClick={() => setEditId(null)}>×</Btn>
                            </>
                          ) : (
                            <>
                              <span className="shrink-0 text-[10px] font-black text-[#ffe9a8]" dir="ltr">{Number(s.value).toLocaleString("en-US")}</span>
                              <span className="shrink-0 text-[8px] font-bold text-white/35" dir="ltr">{s.kills}K</span>
                              <Btn tone="violet" onClick={() => { setEditId(s.id); setEditVal(String(Math.round(Number(s.value)))); }}>{L("edit", "ویرایش")}</Btn>
                              <Btn
                                tone="red"
                                onClick={async () => {
                                  const ok = await rootBoardDelete(ROOT_CODE, s.id);
                                  if (ok) {
                                    sfx.buy();
                                    say(L("row deleted", "ردیف پاک شد"));
                                    await loadBoard(mode, period);
                                    await loadLog();
                                  }
                                }}
                              >
                                ×
                              </Btn>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </Panel>

                  <Panel>
                    <PanelHead icon="plus" color="#4ade80" title={L("inject a row", "تزریق ردیف")} />
                    <div className="flex items-center gap-1 p-1.5">
                      <Input value={injectName} onChange={setInjectName} placeholder={L("player name", "نام بازیکن")} dir={fa ? "rtl" : "ltr"} />
                      <Input value={injectVal} onChange={(v) => setInjectVal(v.replace(/[^0-9.]/g, ""))} placeholder={L("score", "امتیاز")} w="w-[70px]" />
                      <Btn
                        tone="green"
                        onClick={async () => {
                          if (!injectName.trim()) { sfx.error(); return; }
                          const ok = await rootBoardAdd(ROOT_CODE, injectName.trim(), mode, Number(injectVal) || 0);
                          if (ok) {
                            sfx.buy();
                            say(L("row added", "ردیف اضافه شد"));
                            setInjectName("");
                            setInjectVal("");
                            await loadBoard(mode, period);
                            await loadLog();
                          } else {
                            sfx.error();
                            say(L("failed", "نشد"));
                          }
                        }}
                      >
                        {L("ADD", "اضافه کن")}
                      </Btn>
                    </div>
                  </Panel>
                </div>
              )}

              {/* ------------------------------ audit ------------------------------ */}
              {tab === "log" && (
                <Panel>
                  <PanelHead icon="list" color="#22d3ee" title={L("audit trail", "گزارش تغییرات")} right={<Btn tone="cyan" onClick={() => void loadLog()}>{L("refresh", "بروزرسانی")}</Btn>} />
                  <div className="scroll-y flex flex-col gap-[2px] p-1.5" style={{ maxHeight: "52vh" }}>
                    {logRows.length === 0 && <div className="py-3 text-center text-[10px] font-bold text-white/35">{L("nothing logged yet", "هنوز چیزی ثبت نشده")}</div>}
                    {logRows.map((r) => (
                      <div key={r.id} className="rounded-[7px] px-1.5 py-[3px]" style={{ background: "rgba(9,15,34,.7)" }}>
                        <div className="flex items-center gap-1">
                          <span className="shrink-0 rounded bg-white/10 px-1 text-[8px] font-black text-[#a5f3fc]">{r.action}</span>
                          <span className="shrink-0 text-[8px] font-bold text-white/30" dir="ltr">{new Date(r.created_at).toLocaleString("en-GB")}</span>
                        </div>
                        <div className="truncate text-[9px] font-bold text-white/45" dir="ltr">{r.detail}</div>
                      </div>
                    ))}
                  </div>
                </Panel>
              )}

              {msg && (
                <div className="mt-1.5 rounded-[9px] px-2 py-1 text-center text-[10px] font-bold text-[#a5f3fc]" style={{ background: "rgba(34,211,238,.1)", border: "1px solid rgba(34,211,238,.3)" }}>
                  {msg}
                </div>
              )}
            </div>

            <div className="shrink-0 text-center text-[9px] font-bold text-white/30">
              {L("Every change here is written to the audit log.", "هر تغییر اینجا در گزارش ثبت می‌شود.")}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
