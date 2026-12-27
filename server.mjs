// Serves the example pages on http://localhost:<port> and the runtime origin on http://<key>.localhost:<port>.
// Browsers resolve *.localhost to the loopback address and treat it as a secure context, so service workers work,
// and every <key>.localhost is a site of its own. The runtime origin's site is the one @graftweb/runtime ships.
//
//   PORT=8788 node server.mjs
import { siteDir } from "@graftweb/runtime/node";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.env.PORT ?? 8788);
const site = siteDir();
const repo = fileURLToPath(new URL("./", import.meta.url));
const hostOrigin = "http://localhost:" + port;

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

const loaderHeaders = {
  "content-security-policy": "default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors " + hostOrigin,
  "cross-origin-embedder-policy": "require-corp",
  "cache-control": "no-cache",
};
const common = {
  "cross-origin-resource-policy": "cross-origin",
  "origin-agent-cluster": "?1",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};

// The runtime origin, as a deployment of @graftweb/runtime's site serves it, with this server's host page as its host.
async function runtime(res, p) {
  const file = async (rel, extra = {}) => {
    const body = await readFile(join(site, rel));
    res.writeHead(200, { ...common, "content-type": types[extname(rel)] ?? "application/octet-stream", ...extra });
    res.end(body);
  };
  if (p === "/__graft/runtime.json") {
    res.writeHead(200, { ...common, "content-type": "application/json", "cache-control": "no-cache" });
    res.end(JSON.stringify({ hosts: [hostOrigin] }));
    return;
  }
  if (p === "/__graft/sw.js") return file("__graft/sw.js", { "service-worker-allowed": "/", "cache-control": "no-cache" });
  if (p === "/__graft/early.js") return file("__graft/early.js", { "cache-control": "no-cache" });
  if (p === "/__graft/history.js") return file("__graft/history.js", { "cache-control": "no-cache" });
  if (p === "/__graft/sdk/app.js") return file(p.slice(1), { "cache-control": "no-cache" });
  if (/^\/__graft\/sdk\/chunks\/[A-Za-z0-9_-]+\.js$/.test(p)) return file(p.slice(1), { "cache-control": "public, max-age=31536000, immutable" });
  if (/^\/__graft\/init-[0-9a-f]+\.js$/.test(p)) return file(p.slice(1), { "cache-control": "public, max-age=31536000, immutable" });
  return file("__graft/init.html", loaderHeaders);
}

// The example pages and what they load: their own files, the built Vite apps, and the packages' dist/ in node_modules.
const served = /^\/(?:(?:host|erp|check|element|react-host|route-host|apps\/(?:vanilla-notes|plain-shop|mpa-handbook|side-inbox)|apps\/vite-orders\/dist|apps\/react-tasks\/dist)\/|node_modules\/@graftweb\/[a-z-]+\/dist\/)/;
async function host(res, p) {
  if (p === "/") {
    res.writeHead(302, { location: "/host/" }).end();
    return;
  }
  // The React host is built: /react-host/ is its dist/.
  let rel;
  try { rel = decodeURIComponent(p); } catch { res.writeHead(400).end(); return; }
  rel = rel.replace(/\/$/, "/index.html").slice(1).replace(/^(react-host|route-host)\//, "$1/dist/");
  // The route binding host owns every URL below it (its bound paths): what is not one of its files is its page.
  if (rel.startsWith("route-host/dist/") && !rel.startsWith("route-host/dist/assets/")) rel = "route-host/dist/index.html";
  // Backslashes too: on Windows, join() treats them as separators.
  if (!served.test(p) || rel.split(/[\\/]/).includes("..")) { res.writeHead(404).end(); return; }
  let body;
  try { body = await readFile(join(repo, rel)); } catch { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": types[extname(rel)] ?? "application/octet-stream", "cache-control": "no-store" });
  res.end(body);
}

const server = createServer((req, res) => {
  let url;
  try { url = new URL(req.url, "http://" + req.headers.host); } catch { res.writeHead(400).end(); return; }
  const h = url.hostname;
  const go = h === "localhost" ? host : h.endsWith(".localhost") ? runtime : null;
  if (!go) { res.writeHead(421).end(); return; }
  go(res, url.pathname).catch((e) => {
    console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end("internal error");
  });
});
// The loopback address only: this is a development server, not for the network.
server.listen(port, "127.0.0.1", () => console.log("Graft examples on " + hostOrigin + "/host/, /react-host/, /element/, /erp/, /check/"));
