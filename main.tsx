import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { BUILD_TAG } from "./build";

/**
 * GitHub Pages caches HTML for ~10 minutes, and a stale copy of the single-file
 * build has no way of knowing a newer one exists. version.json is tiny and is
 * fetched with `no-store`, so the page can bust its own cache once per session.
 */
function autoUpdate() {
  if (!/^https?:$/.test(location.protocol)) return;
  const KEY = "raven.build.reload";
  try {
    if (sessionStorage.getItem(KEY) === BUILD_TAG) return;
  } catch {
    return;
  }
  fetch(`version.json?t=${Date.now()}`, { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<{ build?: string }>) : null))
    .then((v) => {
      if (!v || !v.build || v.build === BUILD_TAG) return;
      try {
        sessionStorage.setItem(KEY, v.build);
      } catch {
        /* ignore */
      }
      const url = new URL(location.href);
      url.searchParams.set("v", v.build);
      location.replace(url.toString());
    })
    .catch(() => {
      /* offline or file:// — ignore */
    });
}

autoUpdate();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
