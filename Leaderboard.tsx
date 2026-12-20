import { useEffect, useState } from "react";
import { Panel, RankPlate, ScreenFrame, TabStrip } from "./common";
import { Icon } from "./icons";
import { MODES, getMode, type MatchMode } from "./modes";
import { getSkin } from "./skins";
import { claimPeriodPrize, fetchPeriodBoard, fetchCloudStats, formatBoardValue, type BoardPeriod, type BoardRow, type CloudStats } from "./cloud";
import { addCoins, addGems } from "./storage";
import { useLang, useT } from "./i18n";
import { CreatorBadge, useIsCreator } from "./badges";
import { sfx } from "./audio";

const RANK_COLOR = ["#ffd34d", "#d7dee8", "#e08a4b"];

function ModeChip({ id, active, onClick }: { id: MatchMode | string; active: boolean; onClick: () => void }) {
  const md = getMode(id);
  const lang = useLang();
  if (!md) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="card-lift flex shrink-0 items-center gap-1 rounded-[9px] border px-[7px] py-[4px] text-[11px] font-black"
      style={{
        touchAction: "manipulation",
        borderColor: active ? "transparent" : "rgba(126,164,255,.24)",
        background: active
          ? `linear-gradient(180deg, ${md.color}, ${md.color}bb)`
          : "linear-gradient(180deg, rgba(24,34,68,.9), rgba(8,12,26,.94))",
        color: active ? "#08101f" : "rgba(255,255,255,.68)",
        boxShadow: active ? `inset 0 1px 0 rgba(255,255,255,.6), 0 0 16px ${md.color}88` : "inset 0 1px 0 rgba(255,255,255,.1)",
      }}
    >
      <Icon name={md.icon} size={13} color={active ? "#08101f" : md.color} />
      {lang === "fa" ? md.fa : md.name}
    </button>
  );
}

function Row({ r, mode, fa }: { r: BoardRow; mode: MatchMode; fa: boolean }) {
  const t = useT();
  const creator = useIsCreator(r.name);
  const md = getMode(mode);
  const accent = md?.color ?? "#38bdf8";
  const skin = getSkin(r.avatar ?? "rookie");
  const top = r.rank <= 3;
  const tint = top ? RANK_COLOR[r.rank - 1] : r.isMe ? "#fbbf24" : accent;
  return (
    <div
      className="relative flex items-center gap-1.5 overflow-hidden rounded-[10px] px-2 py-[5px]"
      style={{
        border: `1.5px solid ${top || r.isMe ? `${tint}bb` : "rgba(126,164,255,.18)"}`,
        background: `linear-gradient(90deg, ${tint}${top ? "2e" : "18"} 0%, rgba(8,13,28,.92) 62%)`,
        boxShadow: top || r.isMe ? `inset 0 1px 0 rgba(255,255,255,.16), 0 0 18px ${tint}44` : "inset 0 1px 0 rgba(255,255,255,.06)",
      }}
    >
      <RankPlate rank={r.rank} />
      <span
        className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full text-[11px] font-black text-white"
        style={{
          background: `linear-gradient(180deg, ${skin.theme?.[0] ?? accent}, ${skin.theme?.[1] ?? "#0b1020"})`,
          border: `1.5px solid ${(skin.theme?.[0] ?? accent)}cc`,
          boxShadow: `0 0 10px ${(skin.theme?.[0] ?? accent)}55`,
        }}
      >
        {(r.name || "?").slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1">
          <span className="truncate text-[12px] font-extrabold leading-tight text-white">{r.name}</span>
          {creator && <CreatorBadge compact />}
          {r.isMe && <span className="rounded-[4px] bg-[#fbbf24] px-1 text-[8px] font-black text-[#3a1d00]">{t("board.you")}</span>}
        </span>
        <span className="flex items-center gap-2 text-[9px] font-bold text-white/45">
          {r.kills > 0 && <span className="flex items-center gap-[2px]"><Icon name="target" size={9} /> {r.kills}</span>}
          {r.headshots > 0 && <span className="flex items-center gap-[2px]"><Icon name="scope" size={9} /> {r.headshots}</span>}
        </span>
      </span>
      <span className="font-display shrink-0 text-[15px] leading-none" style={{ color: top ? RANK_COLOR[r.rank - 1] : accent, textShadow: `0 0 12px ${tint}66` }}>
        {formatBoardValue(mode, r.value)}
      </span>
      {fa && <span className="sr-only">{md?.fa}</span>}
    </div>
  );
}

export default function Leaderboard({ back }: { back: () => void }) {
  const t = useT();
  const lang = useLang();
  const fa = lang === "fa";
  const [mode, setMode] = useState<MatchMode>("ffa");
  const [period, setPeriod] = useState<BoardPeriod>("week");
  const [prize, setPrize] = useState<string>("");
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [stats, setStats] = useState<CloudStats | null>(null);

  useEffect(() => {
    let alive = true;
    setBusy(true);
    setErr(false);
    fetchPeriodBoard(mode, period)
      .then((r) => {
        if (alive) setRows(r);
      })
      .catch(() => {
        if (alive) {
          setRows(null);
          setErr(true);
        }
      })
      .finally(() => {
        if (alive) setBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [mode, period, nonce]);

  useEffect(() => {
    let alive = true;
    fetchCloudStats().then((s) => {
      if (alive && s) setStats(s);
    });
    return () => {
      alive = false;
    };
  }, [nonce]);

  const me = rows?.find((r) => r.isMe);
  const top = rows?.filter((r) => r.rank <= 25) ?? [];

  return (
    <ScreenFrame
      title={t("board.title")}
      onBack={back}
      right={
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setNonce((n) => n + 1);
          }}
          disabled={busy}
          className="pn pn-edge card-lift flex shrink-0 items-center gap-1 rounded-[9px] px-2 py-[4px] text-[10px] font-black text-[#bfe4ff]"
          style={{ touchAction: "manipulation", borderColor: "rgba(56,189,248,.6)" }}
        >
          <Icon name="reload" size={12} color="#7dd3fc" /> {busy ? t("board.loading") : t("board.refresh")}
        </button>
      }
    >
      <div className="flex h-full flex-col gap-1.5">
        <div className="scroll-x -mx-1 flex shrink-0 gap-1.5 px-1 pb-1">
          {MODES.map((m) => (
            <ModeChip key={m.id} id={m.id} active={m.id === mode} onClick={() => { sfx.click(); setMode(m.id as MatchMode); }} />
          ))}
        </div>

        <TabStrip
          value={period}
          onChange={(p) => { setPeriod(p); setPrize(""); }}
          options={(["day", "week", "month", "year", "all"] as BoardPeriod[]).map((p) => ({
            v: p,
            label: t(("board.p." + p) as never),
          }))}
        />

        <div className="flex shrink-0 items-center justify-between gap-2 px-1 text-[9px] font-extrabold uppercase tracking-widest text-white/35">
          <span className="flex items-center gap-2">
            <span>{t("board.rank")}</span>
            <span>{t("board.player")}</span>
          </span>
          <span className="flex items-center gap-2">
            {stats && <span className="normal-case tracking-normal text-white/30">{t("board.players", { n: stats.players })}</span>}
            <span>{t("board.score")}</span>
          </span>
        </div>

        <Panel className="scroll-y min-h-0 flex-1 p-1.5">
          <div className="flex flex-col gap-1">
            {top.map((r) => (
              <Row key={`${r.rank}-${r.name}`} r={r} mode={mode} fa={fa} />
            ))}
            {rows && top.length === 0 && (
              <div className="rounded-[10px] border border-dashed border-white/15 px-3 py-6 text-center text-[11px] font-bold text-white/50">
                {t("board.empty")}
              </div>
            )}
            {!rows && err && (
              <div className="flex flex-col items-center gap-2 rounded-[10px] border border-[#f87171]/40 bg-[#f87171]/10 px-3 py-6 text-center">
                <Icon name="warn" size={22} color="#fca5a5" />
                <div className="text-[11px] font-bold text-[#fecaca]">{t("board.offline")}</div>
                <button
                  type="button"
                  onClick={() => setNonce((n) => n + 1)}
                  className="pill px-3 py-1 text-[11px] text-white"
                  style={{ touchAction: "manipulation" }}
                >
                  {t("board.retry")}
                </button>
              </div>
            )}
            {!rows && !err && (
              <div className="flex flex-col gap-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-9 animate-pulse rounded-[10px] bg-white/5" />
                ))}
              </div>
            )}
          </div>
        </Panel>

        {me && me.rank > 25 && <Row r={me} mode={mode} fa={fa} />}

        <Panel className="shrink-0 px-2 py-1.5">
          <div className="flex items-center gap-1.5">
            <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: "linear-gradient(180deg,#ffd34d,#c97a00)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 10px rgba(255,186,60,.45)" }}>
              <Icon name="ticket" size={11} color="#5b3300" />
            </span>
            <span className="shrink-0 text-[10px] font-black tracking-wide text-[#ffe9a8]">{t("board.prizes")}</span>
            <span className="section-rule flex-1" />
            {prize && <span className="truncate text-[10px] font-bold text-[#86efac]">{prize}</span>}
          </div>
          <div className="mt-1 flex items-center gap-1">
            <span className="pill pill-gold px-1.5 py-[2px] text-[9px]"><Icon name="crown" size={9} fill color="#ffd34d" /> 1–3 · 50</span>
            <span className="pill pill-violet px-1.5 py-[2px] text-[9px]"><Icon name="star" size={9} fill color="#c4b5fd" /> 4–10 · 15</span>
            <span className="pill px-1.5 py-[2px] text-[9px] text-white/70"><Icon name="gem" size={9} color="#c4b5fd" /> 11–100 · 2</span>
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => {
                sfx.click();
                void claimPeriodPrize(mode, period).then((r) => {
                  if (r.ok) {
                    if (r.coins) addCoins(r.coins);
                    if (r.gems) addGems(r.gems);
                    setPrize(`${t("board.claimed")} #${r.rank} · ${r.coins} / ${r.gems}`);
                    sfx.win();
                  } else setPrize(r.reason === "claimed" ? t("board.already") : t("board.nothing"));
                });
              }}
              className="card-lift shrink-0 rounded-[8px] px-2 py-[3px] text-[10px] font-black text-[#3a1d00]"
              style={{
                touchAction: "manipulation",
                background: "linear-gradient(180deg,#ffd766,#f0a71b 58%,#b96a04)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,.75), 0 0 16px rgba(245,179,1,.5)",
              }}
            >
              {t("board.claim")}
            </button>
          </div>
        </Panel>
        <div className="shrink-0 pb-1 text-center text-[9px] font-bold text-white/35">{t("board.hint")}</div>
      </div>
    </ScreenFrame>
  );
}
