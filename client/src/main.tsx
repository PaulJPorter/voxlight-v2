import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Force dark mode for cinema UI
document.documentElement.classList.add("dark");

if (!window.location.hash) {
  window.location.hash = "#/";
}

createRoot(document.getElementById("root")!).render(<App />);
