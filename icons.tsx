/* ------------------------------------------------------------------ */
/* icon set — every glyph in the game is drawn here, no emoji anywhere  */
/* ------------------------------------------------------------------ */
import type { CSSProperties, ReactNode } from "react";

/** every path is a 24×24 line drawing; "|" separates sub-paths */
const P: Record<string, string> = {
  /* ---- navigation / ui ---- */
  play: "M8 5l11 7-11 7z",
  back: "M15 5l-7 7 7 7",
  check: "M4.5 12.5l5 5L20 7",
  cross: "M6 6l12 12|M18 6L6 18",
  plus: "M12 5v14|M5 12h14",
  minus: "M5 12h14",
  arrow: "M4 12h15|M14 6l6 6-6 6",
  up: "M12 20V5|M5 12l7-7 7 7",
  down: "M12 4v15|M5 12l7 7 7-7",
  chevron: "M9 6l6 6-6 6",
  gear: "M12 9a3 3 0 100 6 3 3 0 000-6z|M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 110-4h.1a1.6 1.6 0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H10a1.6 1.6 0 001-1.5V3a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V10a1.6 1.6 0 001.5 1H21a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z",
  user: "M12 11a3.6 3.6 0 100-7.2A3.6 3.6 0 0012 11z|M4.5 20.5a7.5 7.5 0 0115 0",
  users: "M9 11a3.4 3.4 0 100-6.8A3.4 3.4 0 009 11z|M2.5 20a6.5 6.5 0 0113 0|M16 4.6a3.4 3.4 0 010 6.5|M17.5 14.2a6.5 6.5 0 014 5.8",
  bag: "M5 8h14l-1 12H6z|M9 8V6a3 3 0 016 0v2",
  gift: "M4 11h16v9H4z|M2.6 7.6h18.8V11H2.6z|M12 7.6V20|M12 7.6c-3.4 0-4.6-1.2-4.6-2.6A2 2 0 0112 5a2 2 0 014.6 0c0 1.4-1.2 2.6-4.6 2.6z",
  trophy: "M8 4h8v5a4 4 0 01-8 0z|M8 5.5H5.5V8a3 3 0 003 3|M16 5.5h2.5V8a3 3 0 01-3 3|M12 13v4|M8.5 21h7|M10 17h4v4h-4z",
  medal: "M12 14a4.5 4.5 0 100-9 4.5 4.5 0 000 9z|M8.4 13L6 21l6-2.6L18 21l-2.4-8",
  coin: "M12 21a9 9 0 100-18 9 9 0 000 18z|M12 7.5v9|M14.8 9.8c0-1.2-1.3-2-2.8-2s-2.8.8-2.8 2 1.3 2 2.8 2 2.8.8 2.8 2-1.3 2-2.8 2-2.8-.8-2.8-2",
  lock: "M6 10h12v11H6z|M8.5 10V7.5a3.5 3.5 0 017 0V10",
  star: "M12 3.6l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1-5.4-3-5.4 3 1.1-6.1L3.2 10l6.1-.8z",
  crown: "M3.2 17.6h17.6L19.4 7l-4.3 3.4L12 4.4 8.9 10.4 4.6 7z",
  shield: "M12 3l8 3v6.5c0 4.6-3.4 7.6-8 8.5-4.6-.9-8-3.9-8-8.5V6z",
  warn: "M12 3.6L21.6 20H2.4z|M12 9.5v4.6|M12 17.2v.1",
  info: "M12 21a9 9 0 100-18 9 9 0 000 18z|M12 11v6|M12 7.6v.1",
  flame: "M12 21c3.6 0 6-2.3 6-5.4 0-4.3-4.4-5.6-4.4-9.6-2 1.2-2.6 3-2.6 4.6-1-.6-1.6-1.6-1.8-3C7.6 9 6 11.6 6 15.6 6 18.7 8.4 21 12 21z",
  bolt: "M13 2.5L5 14h5l-1 7.5L18 9h-5.5z",
  skull: "M12 3.5c-4.4 0-7.5 3-7.5 7 0 2.2.9 3.6 2 4.6v3.2c0 .7.6 1.2 1.2 1.2h1.6v-2h1.4v2h2.6v-2h1.4v2h1.6c.7 0 1.2-.5 1.2-1.2v-3.2c1.1-1 2-2.4 2-4.6 0-4-3.1-7-7.5-7z|M9 12.5v.1|M15 12.5v.1",
  target: "M12 20.5a8.5 8.5 0 100-17 8.5 8.5 0 000 17z|M12 15.6a3.6 3.6 0 100-7.2 3.6 3.6 0 000 7.2z|M12 2v3|M12 19v3|M2 12h3|M19 12h3",
  scope: "M12 20a8 8 0 100-16 8 8 0 000 16z|M12 3v5|M12 16v5|M3 12h5|M16 12h5|M12 12h.01",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18z|M12 7.4V12l3.2 2",
  chart: "M4 20V10|M10 20V4|M16 20v-7|M21 20H3",
  dice: "M5 5h14v14H5z|M9 9v.1|M15 9v.1|M12 12v.1|M9 15v.1|M15 15v.1",
  plug: "M9 3v5|M15 3v5|M6.5 8h11v3.5a5.5 5.5 0 01-11 0z|M12 17v4",
  link: "M10 14a4 4 0 015.7 0l2.8-2.8a4 4 0 00-5.7-5.7L11 7.3|M14 10a4 4 0 01-5.7 0l-2.8 2.8a4 4 0 005.7 5.7l1.8-1.8",
  reload: "M20 12a8 8 0 11-2.3-5.6|M20 4v4.5h-4.5",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z|M12 15a3 3 0 100-6 3 3 0 000 6z",
  sound: "M4 9.5h3l4.5-4v13L7 14.5H4z|M16 8.5a5 5 0 010 7|M19 6a8.5 8.5 0 010 12",
  heart: "M12 20s-7.5-4.4-7.5-9.4A4.1 4.1 0 0112 7.8a4.1 4.1 0 017.5 2.8C19.5 15.6 12 20 12 20z",
  scale: "M12 4v16|M5 8h14|M5 8l-2.5 5.5h5z|M19 8l-2.5 5.5h5z|M8 20h8",
  search: "M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z|M16 16l5 5",
  wrench: "M14.5 3.5a5.5 5.5 0 00-6.8 6.8L3.5 14.5l6 6 4.2-4.2a5.5 5.5 0 006.8-6.8l-3.4 3.4-3-3z",
  package: "M12 3l8 4.2v9.6L12 21l-8-4.2V7.2z|M4 7.2l8 4.2 8-4.2|M12 11.4V21",
  book: "M4 4.5h6a3 3 0 013 3V20a3 3 0 00-3-2.5H4z|M20 4.5h-6a3 3 0 00-3 3V20a3 3 0 013-2.5h6z",
  flag: "M6 3v18|M6 4.5h12l-2.2 4 2.2 4H6",
  swords: "M4 3.5l8.5 8.5|M4 3.5h3.4v3.4|M20 3.5L11.5 12|M20 3.5h-3.4v3.4|M8.5 14.5l-4 4 1.5 1.5 4-4|M13 12l3.5 3.5 3 3-1.5 1.5-3-3L12 13.5",
  fist: "M6 10.5a2 2 0 114 0|M10 10.5a2 2 0 114 0|M14 10.5a2 2 0 114 0v4.5a6 6 0 01-6 6h-1a6 6 0 01-6-6v-2.5a2 2 0 014 0",
  virus: "M12 19a7 7 0 100-14 7 7 0 000 14z|M12 5V2|M12 22v-3|M5 12H2|M22 12h-3|M9.5 12v.1|M14.5 12v.1|M12 15.5v.1",
  bomb: "M11 21a7 7 0 100-14 7 7 0 000 14z|M15.5 8.5l2-2|M17 3.5l1 1|M20.5 7l-1 1|M20.5 3.5l-1 4 04-4z",
  grenade: "M12 21a6.5 6.5 0 100-13 6.5 6.5 0 000 13z|M12 8V5|M10 5h4|M16 5.5l2-2|M5 9l2 1",
  /* ---- modes ---- */
  skullcross: "M12 3.5c-4.2 0-7 2.9-7 6.7 0 2 .8 3.4 1.9 4.4v2.8c0 .7.5 1.1 1.1 1.1h1.5v-1.9h1.3v1.9h2.4v-1.9h1.3v1.9H16c.6 0 1.1-.4 1.1-1.1v-2.8c1.1-1 1.9-2.4 1.9-4.4 0-3.8-2.8-6.7-7-6.7z",
  /* ---- maps ---- */
  city: "M3 21V9l4-2v14|M7 21V5l5-2v18|M12 21V11l5 2v8|M17 21V13l4 1.5V21|M2.5 21h19",
  dunes: "M2.5 18c3.5-6 5.5-2 7.5-5s4-6 6-6 3.5 3 5.5 3|M2.5 21h19|M13.5 12.5a3.4 3.4 0 100-6.8 3.4 3.4 0 000 6.8z",
  factory: "M3 21V11l5 3V9l5 3V8l5 2v11z|M2.5 21h19|M6 16v2|M11 16v2|M16 16v2|M18 8V4h3v4",
  palms: "M12 21V10|M12 10c-3.5-1.5-6 0-6 0s1.5-3.5 6-2.5c4.5-1 6 2.5 6 2.5s-2.5-1.5-6 0z|M12 10c1.5-3 4-3.5 4-3.5s-2 3-1 6|M12 10c-1.5-3-4-3.5-4-3.5s2 3 1 6|M9 5.5c1.5-1 3.5-1 5 0",
  snow: "M12 2.5v19|M3.8 7.2l16.4 9.6|M20.2 7.2L3.8 16.8|M12 6l-2.5-2.5|M12 6l2.5-2.5|M12 18l-2.5 2.5|M12 18l2.5 2.5",
  globe: "M12 21a9 9 0 100-18 9 9 0 000 18z|M3 12h18|M12 3c3 3 3 15 0 18|M12 3c-3 3-3 15 0 18",
  anchor: "M12 8.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z|M12 8.5V21|M6 12H3a9 9 0 0018 0h-3|M8.5 5.5h7",
  castle: "M3 21V8l3 2V6l3 2V5l3-2 3 2v3l3-2v4l3-2v13z|M2.5 21h19|M10 21v-5h4v5",
  container: "M3 6h18v12H3z|M7 6v12|M12 6v12|M17 6v12|M5 9h2|M10 9h4|M15 9h4|M5 15h2|M10 15h4|M15 15h4",
  house: "M3 11l9-7 9 7|M5.5 9.5V21h13V9.5|M10 21v-6h4v6",
  bank: "M3 9.5L12 4l9 5.5z|M6 11v7|M10 11v7|M14 11v7|M18 11v7|M3 21h18",
  stadium: "M12 13.5c5.2 0 9.5-2 9.5-4.5S17.2 4.5 12 4.5 2.5 6.5 2.5 9s4.3 4.5 9.5 4.5z|M2.5 9v6c0 2.5 4.3 4.5 9.5 4.5s9.5-2 9.5-4.5V9|M12 11.5c2.5 0 4.5-.9 4.5-2s-2-2-4.5-2-4.5.9-4.5 2 2 2 4.5 2z",
  /* ---- weapons ---- */
  sniper: "M2.5 13.5h15l3-1v2.5h-2l-1 3h-3l.6-3H9l-1.5 3H5l1-3H2.5z|M9.5 10.5h5v2h-5z|M11 8.5h2",
  rifle: "M2.5 13h8l3-2h6l2 1.5v2h-4l-1.5 3h-3l1-3H9l-2 3H5l1-3H2.5z|M10 11.5h4",
  shotgun: "M2.5 12.5h13l1-1h4v3h-4l-1 1h-1l-1 3h-3l1-3H9l-1.5 3H5l1-3H2.5z|M5 10.5h9",
  pistol: "M4 11h9l3-1h4v2.5h-3l-1 2.5h-3l-.6 3H9l.6-3H6l-2 1z|M7.5 11v2.5",
  /* ---- gameplay buttons ---- */
  fire: "M12 20a7 7 0 100-14 7 7 0 000 14z|M12 2v4|M12 18v4|M2 12h4|M18 12h4",
  slide: "M4 8l6 4-6 4z|M12 8l6 4-6 4z|M20 6v12",
  prone: "M3 18h13|M5 15h6|M17.5 8.5a2 2 0 100-4 2 2 0 000 4z|M15.5 10.5l3-1|M18.5 9.5V14",
  dance: "M12 5.5a2 2 0 100-4 2 2 0 000 4z|M12 6v6l3 5|M12 12l-3 5|M8 8l4 1 4-1",
  grenadeIcon: "M12 21a6.5 6.5 0 100-13 6.5 6.5 0 000 13z|M12 8V5.5|M10 5.5h4|M15.5 6l2-2",
  jump: "M12 20V5|M6 11l6-6 6 6|M6 21h12",
  move: "M12 3v18|M3 12h18|M9 6l3-3 3 3|M9 18l3 3 3-3|M6 9l-3 3 3 3|M18 9l3 3-3 3",
  /* ---- misc ---- */
  dot: "M12 12h.01",
  dash: "M6 12h12",
  carry: "M4 12l3-3 3 3-3 3z|M11 12l3-3 3 3-3 3z|M18 12l3-3v6z",
  repair: "M14.5 3.5a5.5 5.5 0 00-6.8 6.8L3.5 14.5l6 6 4.2-4.2a5.5 5.5 0 006.8-6.8l-3.4 3.4-3-3z",
  cured: "M4 12h5l2-4 3 8 2-4h4",
  reactor: "M12 21a9 9 0 100-18 9 9 0 000 18z|M12 7c2 1.6 3 3.2 3 5s-1 3.2-3 5c-2-1.8-3-3.2-3-5s1-3.4 3-5z",
};

export type IconName = keyof typeof P | string;

export function Icon({
  name,
  size = 20,
  color,
  className,
  stroke = 2,
  fill,
  style,
  children,
}: {
  name: IconName;
  size?: number;
  color?: string;
  className?: string;
  stroke?: number;
  /** fill the shape (crown, star, play …) */
  fill?: boolean;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const d = P[name] ?? P.dot;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      style={{ display: "block", flexShrink: 0, ...style }}
      fill={fill ? color ?? "currentColor" : "none"}
      stroke={color ?? "currentColor"}
      strokeWidth={fill ? 0 : stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {d.split("|").map((p, i) => (
        <path key={i} d={p} />
      ))}
      {children}
    </svg>
  );
}

/** wrapper for mode / map badges: icon inside a coloured rounded tile */
export function IconBadge({
  name,
  color,
  size = 34,
  padding = 0.62,
}: {
  name: IconName;
  color: string;
  size?: number;
  padding?: number;
}) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-lg"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(160deg, ${color}33, ${color}12)`,
        border: `1px solid ${color}66`,
        boxShadow: `0 0 12px ${color}33`,
      }}
    >
      <Icon name={name} size={size * padding} color={color} />
    </span>
  );
}
