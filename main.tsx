import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./skyline.css";
import App from "./App";
import "./nightfall.css";
import "./Storm.css";
/* offline shell: after the first visit the game boots with no connection.
   Registered only in the packed production build so the dev server never
   serves a stale copy. */
const PROD = (import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD;
if (PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* private mode / unsupported: the game still runs online */
    });
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
