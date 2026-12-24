import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./index.css";
import { applyWaitingUpdateAtStart, registerServiceWorker } from "./pwa/serviceWorker";
import { startAnalytics } from "./analytics/track";
import { loadOfferLanding } from "./funnel/landing/offerRoute";

// The Dutch landing's chunk, fetched alongside the update check below; if it fails now, the route asks for it again.
const landing = window.location.pathname === "/" ? loadOfferLanding().catch(() => undefined) : undefined;

// A waiting new version may only take over here, before anything is rendered.
applyWaitingUpdateAtStart().then(async () => {
  startAnalytics();
  await landing;
  createRoot(document.getElementById("root")!).render(<App />);
  registerServiceWorker();
});
