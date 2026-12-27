import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { GraftHostProvider } from "@graftweb/react/host";
import { Demo } from "./Demo";
import { basename } from "./apps";

// ?runtime=<origin template> embeds another runtime origin; else the page's <meta name="graft-runtime">, where
// "{app}.localhost" means {app}.<this server> (server.mjs serves the runtime origin on every *.localhost).
const meta = document.querySelector<HTMLMetaElement>('meta[name="graft-runtime"]')!.content;
const runtime = new URLSearchParams(location.search).get("runtime") ?? (meta === "{app}.localhost" ? location.protocol + "//{app}." + location.host : meta);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <GraftHostProvider options={{ name: "Graft route binding demo", runtime: { origin: runtime }, debug: true }} fallback={<p>Starting the host…</p>}>
        <Demo />
      </GraftHostProvider>
    </BrowserRouter>
  </StrictMode>,
);
