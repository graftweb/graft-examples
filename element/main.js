import { createHost } from "@graftweb/host";
import { defineGraftElement } from "@graftweb/host/element";

const $ = (id) => document.getElementById(id);
const log = (...parts) => {
  const li = document.createElement("li");
  li.textContent = parts.join(" ");
  $("log").prepend(li);
};

const host = await createHost({
  name: "Graft element demo",
  // ?runtime=<origin template> embeds another runtime origin; {app}.<this host> by default (server.mjs).
  runtime: { origin: new URLSearchParams(location.search).get("runtime") ?? location.protocol + "//{app}." + location.host },
});
// For the end-to-end tests, which drive this page (e2e/element.spec.ts).
globalThis.graftDemo = { host };

// What the notes app calls (apps/vanilla-notes).
host.expose("demo.listOrders", () => [{ id: "1", customer: "Acme", total: 120, overdue: true }]);

// <graft-app> for this host (Graft docs/design/04 §SDK.6.3).
defineGraftElement(host);

const files = {};
for (const name of ["graft.json", "index.html"]) files[name] = new Uint8Array(await (await fetch("../apps/vanilla-notes/" + name)).arrayBuffer());
const app = await host.apps.install({ files });
log("installed", app.appId);

// Attributes: app-id, params (JSON), route, instance-id, version, keep-alive. Events: graft-state, graft-navigate,
// graft-error. Moving the element keeps its instance; removing it ends the instance (keep-alive: hibernates it).
const el = document.createElement("graft-app");
el.setAttribute("app-id", app.appId);
el.setAttribute("params", JSON.stringify({ greeting: "from an element" }));
el.addEventListener("graft-state", (e) => log("state", e.detail.prev, "→", e.detail.state));
el.addEventListener("graft-error", (e) => log("app error", e.detail.message));
$("left").append(el);
$("status").textContent = "ready";

$("move").onclick = () => (el.parentElement === $("left") ? $("right") : $("left")).append(el);
$("remove").onclick = () => el.remove();
$("add").onclick = () => $("left").append(el);
