// A Graft host in Tauri: createHost with the graft:// runtime and storage on disk (@graftweb/host-tauri). Two apps
// from the app SDK the frontend ships at /__graft/sdk/: one keeps a run counter in its storage domain and exposes a
// method, the other calls that method through the host. A third app, without the SDK, is bound to the host's path
// /bound: its routes are the host page's URL. The page reports to the Rust side and the window closes.
import { createHost } from "@graftweb/host";
import { tauriBackend, tauriRuntime } from "@graftweb/host-tauri";

const out = document.getElementById("out")!;
const invoke = (globalThis as unknown as { __TAURI_INTERNALS__: { invoke(c: string, a?: unknown): Promise<unknown> } }).__TAURI_INTERNALS__.invoke;
// One report: the timeout's, or the checks' (iOS keeps the app running after it).
let reported = false;
const report = (r: unknown) => {
  if (reported) return;
  reported = true;
  out.textContent = JSON.stringify(r, null, 2);
  return invoke("report", { json: JSON.stringify(r) });
};

const app = (id: string, script: string) => ({
  "graft.json": JSON.stringify({ graft: 1, id, version: "1.0.0", exports: { methods: ["counter.runs"] } }),
  "index.html": '<!doctype html><meta charset="utf-8"><title>' + id + '</title><p id="out">…</p>' +
    '<script type="module">import { connect } from "/__graft/sdk/app.js";\n' + script + "</script>",
});

async function main() {
  const host = await createHost({
    name: "Graft on Tauri",
    runtime: { origin: "graft://{app}", provider: tauriRuntime() },
    storage: await tauriBackend(),
  });
  host.expose("demo.hello", (name: string, ctx: { caller: { kind: string; appId?: string } }) => "hello " + name + " from " + ctx.caller.appId);

  await host.apps.install({ files: app("dev.graft.example.counter", [
    "const app = await connect();",
    "const file = (await app.storage.app()).file('runs.txt');",
    "const runs = (await file.exists() ? Number(await file.readText()) : 0) + 1;",
    "await file.writeText(String(runs));",
    "// Larger than what the tree keeps inline in IndexedDB: its contents go to the plugin's object store on disk.",
    "await (await app.storage.app()).file('big.bin').write(new Uint8Array(100000).fill(runs));",
    "app.expose('counter.runs', () => runs, { allow: '*' });",
    "document.getElementById('out').textContent = await app.call('host', 'demo.hello', 'counter') + ' · run ' + runs;",
    "app.ready();",
  ].join("\n")) });
  await host.apps.install({ files: app("dev.graft.example.caller", [
    "const app = await connect();",
    "app.expose('caller.ask', () => app.call('dev.graft.example.counter', 'counter.runs'));",
    "// Whether the app's own IndexedDB on its graft origin outlives a restart (informational: apps keep data in the",
    "// host's storage). It counts the runs it has seen; 1 on every run means the webview does not keep it.",
    "app.expose('caller.ownIndexedDB', () => new Promise((res) => {",
    "  const q = indexedDB.open('probe');",
    "  q.onupgradeneeded = () => q.result.createObjectStore('s');",
    "  q.onerror = () => res('error: ' + (q.error && q.error.name));",
    "  q.onsuccess = () => {",
    "    const tx = q.result.transaction('s', 'readwrite');",
    "    const g = tx.objectStore('s').get('runs');",
    "    g.onsuccess = () => { const n = (g.result || 0) + 1; tx.objectStore('s').put(n, 'runs'); tx.oncomplete = () => res(n); };",
    "  };",
    "}));",
    "document.getElementById('out').textContent = location.origin;",
    "app.ready();",
  ].join("\n")) });

  // Route binding: a single-page app without the SDK, its own pushState and popstate only ("routing": { "bindable": true }).
  // It goes to /next at once; after a traversal it marks its route with ?popped=1, so the host URL shows it saw it.
  await host.apps.install({ files: {
    "graft.json": JSON.stringify({ graft: 1, id: "dev.graft.example.bound", version: "1.0.0", routing: { bindable: true } }),
    "index.html": '<!doctype html><meta charset="utf-8"><title>bound</title><p id="out">…</p><script>' +
      'const show = () => { document.getElementById("out").textContent = location.pathname + location.search; };' +
      'addEventListener("popstate", () => { if (!location.search) history.replaceState(null, "", location.pathname + "?popped=1"); show(); });' +
      'history.pushState(null, "", "/next"); show();</script>',
  } });

  const box = document.getElementById("apps")!;
  const el = () => box.appendChild(document.createElement("div"));
  const counter = host.mount("dev.graft.example.counter", el());
  const caller = host.mount("dev.graft.example.caller", el());
  await Promise.all([counter.ready, caller.ready]);
  const runs = await counter.call("counter.runs");
  const viaHost = await caller.call("caller.ask");
  const appIndexedDB = await caller.call("caller.ownIndexedDB").catch((e: Error) => String(e));
  const objects = ((await invoke("plugin:graft|obj_list")) as string[]).length;
  const binding = await bindingRun(host, el()).catch((e: Error) => ({ error: String(e?.message ?? e) }));
  const frames = [...document.querySelectorAll("iframe")].slice(0, 2).map((f) => f.src);
  const origins = frames.map((s) => new URL(s).protocol + "//" + new URL(s).host);
  // graft://<key> on macOS, iOS and Linux; http(s)://graft.<key>.localhost on Windows and Android.
  const graftOrigin = (o: string) => /^graft:\/\/[a-z2-7]+$/.test(o) || /^https?:\/\/graft\.[a-z2-7]+\.localhost$/.test(o);
  const checks = {
    graftOrigins: origins.length === 2 && origins.every(graftOrigin) && origins[0] !== origins[1],
    ready: counter.state === "ready" && caller.state === "ready",
    appToAppThroughHost: viaHost === runs,
    storageKept: typeof runs === "number" && runs >= 1,
    contentsOnDisk: objects >= 1,
    routeBinding: "urls" in binding && binding.ok,
  };
  await report({ platform: navigator.userAgent, runs, viaHost, objects, origins, appIndexedDB, binding, checks, ok: Object.values(checks).every(Boolean) });
}

/**
 * The bound app's push becomes the host's URL (a replace: nothing the user did made it), a host navigation becomes an
 * entry the app follows, and the host's back reaches the app as a traversal.
 */
async function bindingRun(host: Awaited<ReturnType<typeof createHost>>, container: HTMLElement) {
  const here = () => location.pathname + location.search;
  const until = async (what: string, ok: () => boolean) => {
    for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 50));
    if (!ok()) throw new Error("timed out waiting for " + what + " (at " + here() + ")");
    return here();
  };
  history.replaceState(null, "", "/bound");
  const bound = host.mount("dev.graft.example.bound", container, { bind: { path: "/bound" } });
  await bound.ready;
  const urls = [await until("the app's push", () => location.pathname === "/bound/next")];
  await bound.navigate("/other");
  urls.push(await until("the host's navigation", () => location.pathname === "/bound/other"));
  history.back();
  urls.push(await until("the traversal back", () => here() === "/bound/next?popped=1"));
  const shim = host.diagnostics().bindings.find((b) => b.key === "path:/bound")?.shim;
  return { urls, route: bound.route, shim, ok: shim === "active" && bound.route === "/next?popped=1" };
}

main().catch((e) => report({ ok: false, error: String(e?.stack ?? e) }));
// A webview's first start on a CI runner can take tens of seconds (WebKitGTK under xvfb).
setTimeout(() => report({ ok: false, timeout: true }), 60_000);
