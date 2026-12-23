/**
 * The main page is Raven Aftershock (built from ./aftershock). This copies its
 * single-file build to the repository root so GitHub Pages serves it at "/".
 * The older R8.5 build stays reachable as classic.html.
 */
import { copyFileSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const built = resolve(root, "aftershock/index.html");
if (!existsSync(built)) {
  console.error("aftershock/index.html is missing — run the aftershock build first");
  process.exit(1);
}
copyFileSync(built, resolve(root, "index.html"));
copyFileSync(built, resolve(root, "aftershock.html"));
const html = readFileSync(built, "utf8");
const tag = /RAVEN · ([A-Za-z0-9.\-]+)/.exec(html)?.[1] ?? "unknown";
writeFileSync(resolve(root, "version.json"), `${JSON.stringify({ build: tag })}\n`);
console.log(`index.html + aftershock.html updated from aftershock build (${(html.length / 1024).toFixed(0)} kB)`);
