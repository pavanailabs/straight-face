import "@fontsource/dela-gothic-one/latin-400.css";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/martian-mono";
import "./styles.css";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { listenForFirstTap } from "./lib/sound";

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL);

listenForFirstTap();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConvexProvider client={convex}>
      <App />
    </ConvexProvider>
  </StrictMode>,
);
