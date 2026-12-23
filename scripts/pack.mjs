/** Make the standalone offline file beside the sources. No publishing. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const built = resolve(root, "dist/app.html");
const target = resolve(root, "index.html");

if (!existsSync(built)) {
  console.error("dist/app.html is missing — did the vite build run?");
  process.exit(1);
}

const notices = readFileSync(resolve(root,"THIRD-PARTY-NOTICES.txt"),"utf8");
const html = readFileSync(built, "utf8").replace("</body>", () => '<script type="text/plain" id="type-icon-credits">'+notices+'</script></body>');
// the app talks to our own Supabase project only; nothing else may be loaded
if(!/connect-src[^"]*xorsueznslmcmkfqizqn\.supabase\.co/.test(html)||/<script[^>]+\ssrc=|<link[^>]+href="https?:/i.test(html)){
  throw new Error("publish check failed: external resources or unexpected network access");
}
writeFileSync(built,html);
writeFileSync(target, html);

// Local build metadata for the source package
const tagSrc = readFileSync(resolve(root, "build.ts"), "utf8");
const tag = /BUILD_TAG\s*=\s*"([^"]+)"/.exec(tagSrc)?.[1] ?? "dev";
writeFileSync(resolve(root, "version.json"), `${JSON.stringify({ build: tag })}\n`);

console.log(`index.html updated from dist/app.html (${(html.length / 1024).toFixed(0)} kB), build ${tag}`);
