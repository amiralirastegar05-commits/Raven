/**
 * Copies the single-file build to the repository root as index.html so that
 * GitHub Pages (legacy build, main branch, "/" root) serves it directly.
 */
import { copyFileSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const built = resolve(root, "dist/app.html");
const target = resolve(root, "index.html");

if (!existsSync(built)) {
  console.error("dist/app.html is missing — did the vite build run?");
  process.exit(1);
}

const html = readFileSync(built, "utf8");
writeFileSync(target, html);

// the tag the client compares against, so a cached copy can refresh itself
const tagSrc = readFileSync(resolve(root, "build.ts"), "utf8");
const tag = /BUILD_TAG\s*=\s*"([^"]+)"/.exec(tagSrc)?.[1] ?? "dev";
writeFileSync(resolve(root, "version.json"), `${JSON.stringify({ build: tag })}\n`);

console.log(`index.html updated from dist/app.html (${(html.length / 1024).toFixed(0)} kB), build ${tag}`);
