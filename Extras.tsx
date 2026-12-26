import { useMemo, useState } from "react";

import { Btn, Coin, GemChip, Meter, Panel, ScreenFrame, TabStrip } from "./common";
import { Icon } from "./icons";
import { sfx } from "./audio";
import { useLang, useT } from "./i18n";
import { addGems } from "./storage";
import {
  MISSION_ALL_GEMS, WHEEL, achList, claimAchievement, claimMission, missionList, spinWheel, streakInfo, claimStreak, wheelReady, todayKey, streakGems,
} from "./progress";
/* shared bits */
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
    // the pointer sits at 12 o'clock and every label travels with the disc:
    // landing exactly on the winner's centre means the slice under the needle
    // is the prize the server already paid out for
    const targetMod = ((-(res.index * step)) % 360 + 360) % 360;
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
      <div className="rv-wheel flex h-full flex-col items-center justify-center gap-2">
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
                className="wheel-arm pointer-events-none absolute inset-2 rounded-full"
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
            <span className="font-display text-[13px] text-white">{t("wheel.won", { n: `${won.amount} ${won.kind === "gems" ? t("menu.gems") : won.kind === "xp" ? "XP" : fa ? "ری‌کوین" : "RayCoins"}` })}</span>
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
