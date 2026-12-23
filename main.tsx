import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./skyline.css";
import App from "./App";
import "./nightfall.css";
import "./Storm.css";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
