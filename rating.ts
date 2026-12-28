/**
 * Myket "rate & review" hand-off.
 *
 * The intent (`myket://comment?id=<package>`) can only be fired by the native shell, because the
 * packaged WebView blocks every navigation. GameActivity exposes `RavenLocal.rate()` for that and
 * also catches a plain `location.href = "myket://…"`. In a normal browser we simply open the store
 * page in a new tab. Either way it only happens after the player taps "open", never on its own.
 */
export const MYKET_PACKAGE = "com.webapp.raven";
export const MYKET_COMMENT = `myket://comment?id=${MYKET_PACKAGE}`;
export const MYKET_WEB = `https://myket.ir/app/${MYKET_PACKAGE}`;

/** how many finished matches before the lobby asks once */
export const ASK_AFTER_MATCHES = 5;

/** paid once, the first time the player actually opens the review page */
export const RATE_REWARD = { coins: 5000, gems: 50 };

type Shell = { rate?: () => void; exportProgress?: (data: string) => void };

function shell(): Shell | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { RavenLocal?: Shell }).RavenLocal;
}

/** true inside the installed APK — the bridge object only exists there */
export function inShell(): boolean {
  return !!shell();
}

/** QA escape hatch: `?rate=1` forces the lobby prompt on the web build */
export function forced(): boolean {
  return typeof location !== "undefined" && /(?:^|[?&])rate=1(?:&|$)/.test(location.search);
}

/** opens the store page; reports which route was taken */
export function openStore(): "intent" | "scheme" | "web" {
  const bridge = shell();
  if (bridge && typeof bridge.rate === "function") {
    try {
      bridge.rate();
      return "intent";
    } catch {
      /* the bridge can be gone after a reload — fall through */
    }
  }
  if (bridge) {
    location.href = MYKET_COMMENT;
    return "scheme";
  }
  const tab = window.open(MYKET_WEB, "_blank", "noopener,noreferrer");
  if (!tab) location.href = MYKET_WEB;
  return "web";
}

/** one ask per save: `rateAsk` remembers we asked, `rated` remembers the player went through */
export function shouldAsk(matches: number, s: { rateAsk?: number; rated?: number }): boolean {
  if (s.rated || s.rateAsk) return false;
  return matches >= ASK_AFTER_MATCHES;
}
