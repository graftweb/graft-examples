import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GraftProvider } from "@graftweb/react/app";
import { Tasks } from "./Tasks";

// GraftProvider connects, renders the children, then calls app.ready(): the methods and subscriptions the children
// register in their effects are in place before the host's calls are delivered (Graft docs/design/04 §SDK.6.2).
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <GraftProvider options={{ fallback: "standalone" }} fallback={<p>Connecting…</p>}>
      <Tasks />
    </GraftProvider>
  </StrictMode>,
);
