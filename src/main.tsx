import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
async function boot() {
  if (import.meta.env.MODE === "preview") await import("./preview");
  createRoot(document.getElementById("root")!).render(<App />);
}
boot();
