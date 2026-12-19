import { useEffect, useState } from "react";
import { Btn, ScreenFrame } from "./common";
import { Icon } from "./icons";
import { MODES, getMode, type MatchMode } from "./modes";
import { getSkin } from "./skins";
import { claimPeriodPrize, fetchPeriodBoard, fetchCloudStats, formatBoardValue, type BoardPeriod, type BoardRow, type CloudStats } from "./cloud";
import { addCoins, addGems } from "./storage";
import { useLang, useT } from "./i18n";
import { CreatorBadge, useIsCreator } from "./badges";
import { sfx } from "./audio";

const RANK_COLOR = ["#ffd34d", "#cbd5e1", "#e08a4b"];

function ModeChip({ id, active, onClick }: { id: MatchMode | string; active: boolean; onClick: () => void }) {
  const md = getMode(id);
  const lang = useLang();
  if (!md) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="btn-3d flex shrink-0 items-center gap-1 rounded-lg border-2 px-2 py-1 text-[11px] font-black"
      style={{
        borderColor: active ? md.color : "rgba(255,255,255,0.14)",
        background: active ? `${md.color}33` : "rgba(0,0,0,0.4)",
        color: active ? "#fff" : "rgba(255,255,255,0.65)",
        touchAction: "manipulation",
      }}
    >
      <Icon name={md.icon} size={14} color={active ? md.color : "rgba(255,255,255,0.55)"} />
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
  return (
    <div
      className="flex items-center gap-2 rounded-xl border px-2 py-1"
      style={{
        borderColor: r.isMe ? "#fbbf24" : top ? `${RANK_COLOR[r.rank - 1]}66` : "rgba(255,255,255,0.1)",
        background: r.isMe ? "rgba(251,191,36,0.14)" : top ? `${RANK_COLOR[r.rank - 1]}12` : "rgba(0,0,0,0.3)",
      }}
    >
      <span
        className="font-display flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[13px] leading-none"
        style={{
          background: top ? RANK_COLOR[r.rank - 1] : "rgba(255,255,255,0.12)",
          color: top ? "#2a1a00" : "rgba(255,255,255,0.7)",
        }}
      >
        {r.rank}
      </span>
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black"
        style={{ background: `${(skin.theme?.[0] ?? "#38bdf8")}44`, color: "#fff", border: `1px solid ${skin.theme?.[0] ?? "#38bdf8"}` }}
      >
        {(r.name || "?").slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1">
          <span className="truncate text-[12px] font-extrabold leading-tight text-white">{r.name}</span>
          {creator && <CreatorBadge />}
          {r.isMe && <span className="rounded bg-[#fbbf24] px-1 text-[8px] font-black text-[#3a1d00]">{t("board.you")}</span>}
        </span>
        <span className="flex items-center gap-1.5 text-[9px] font-bold text-white/45">
          {r.kills > 0 && <span className="flex items-center gap-0.5"><Icon name="target" size={9} /> {r.kills}</span>}
          {r.headshots > 0 && <span className="flex items-center gap-0.5"><Icon name="scope" size={9} /> {r.headshots}</span>}
        </span>
      </span>
      <span className="font-display shrink-0 text-[15px] leading-none" style={{ color: accent }}>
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
        <Btn
          variant="blue"
          onClick={() => {
            sfx.click();
            setNonce((n) => n + 1);
          }}
          disabled={busy}
          className="flex items-center gap-1 px-2 py-1 text-[11px]"
          style={{ touchAction: "manipulation" }}
        >
          <Icon name="reload" size={14} color="#fff" /> {busy ? t("board.loading") : t("board.refresh")}
        </Btn>
      }
    >
      <div className="flex h-full flex-col gap-1.5">
        <div className="scroll-x -mx-1 flex shrink-0 gap-1 overflow-x-auto px-1 pb-1">
          {MODES.map((m) => (
            <ModeChip key={m.id} id={m.id} active={m.id === mode} onClick={() => { sfx.click(); setMode(m.id as MatchMode); }} />
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {(["day", "week", "month", "year", "all"] as BoardPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => { sfx.click(); setPeriod(p); setPrize(""); }}
              className={`glass glass-press flex-1 rounded-lg py-0.5 text-[10px] font-black ${period === p ? "text-white" : "text-white/50"}`}
              style={{ borderColor: period === p ? "#fbbf24" : "rgba(255,255,255,.14)", background: period === p ? "rgba(251,191,36,.2)" : undefined, touchAction: "manipulation" }}
            >
              {t(("board.p." + p) as never)}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 text-[9px] font-extrabold uppercase tracking-widest text-white/40">
          <span className="flex items-center gap-2">
            <span>{t("board.rank")}</span>
            <span>{t("board.player")}</span>
          </span>
          <span className="flex items-center gap-2">
            {stats && <span className="normal-case tracking-normal text-white/30">{t("board.players", { n: stats.players })}</span>}
            <span>{t("board.score")}</span>
          </span>
        </div>

        <div className="scroll-y min-h-0 flex-1 pe-0.5">
          <div className="flex flex-col gap-1">
            {top.map((r) => (
              <Row key={`${r.rank}-${r.name}`} r={r} mode={mode} fa={fa} />
            ))}
            {rows && top.length === 0 && (
              <div className="rounded-xl border border-dashed border-white/15 px-3 py-6 text-center text-[11px] font-bold text-white/50">
                {t("board.empty")}
              </div>
            )}
            {!rows && err && (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-[#f87171]/40 bg-[#f87171]/10 px-3 py-6 text-center">
                <Icon name="warn" size={22} color="#fca5a5" />
                <div className="text-[11px] font-bold text-[#fecaca]">{t("board.offline")}</div>
                <Btn variant="dark" onClick={() => setNonce((n) => n + 1)} className="px-3 py-1 text-[11px]">
                  {t("board.retry")}
                </Btn>
              </div>
            )}
            {!rows && !err && (
              <div className="flex flex-col gap-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-8 animate-pulse rounded-xl bg-white/5" />
                ))}
              </div>
            )}
          </div>
        </div>

        {me && me.rank > 25 && (
          <div className="shrink-0">
            <Row r={me} mode={mode} fa={fa} />
          </div>
        )}

        <div className="glass shrink-0 rounded-lg px-2 py-1">
          <div className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-widest text-white/45">
            <Icon name="ticket" size={11} color="#fbbf24" /> {t("board.prizes")}
            <span className="flex-1" />
            {prize && <span className="normal-case tracking-normal text-[#86efac]">{prize}</span>}
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-[9px] font-bold">
            <span className="flex items-center gap-0.5 rounded bg-[#fbbf24]/20 px-1 py-px text-[#ffe27a]"><Icon name="crown" size={9} fill color="#ffd34d" /> 1–3 · 50</span>
            <span className="flex items-center gap-0.5 rounded bg-[#a78bfa]/20 px-1 py-px text-[#ddd6fe]"><Icon name="star" size={9} fill color="#c4b5fd" /> 4–10 · 15</span>
            <span className="flex items-center gap-0.5 rounded bg-white/10 px-1 py-px text-white/65"><Icon name="gem" size={9} color="#c4b5fd" /> 11–100 · 2</span>
            <span className="flex-1" />
            <Btn
              variant="orange"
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
              className="px-1.5 py-0.5 text-[9px]"
            >
              {t("board.claim")}
            </Btn>
          </div>
        </div>
        <div className="shrink-0 pb-1 text-center text-[9px] font-bold text-white/35">{t("board.hint")}</div>
      </div>
    </ScreenFrame>
  );
}
