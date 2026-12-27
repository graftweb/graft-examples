#!/usr/bin/env node
// Builds the demo site (.github/workflows/pages.yml): the example hosts, the browser check page and the
// packages' dist/ they import from node_modules, laid out as in the repository so that their import maps still resolve.
//
//   node build-site.mjs [--out _site] [--runtime https://{app}.graftrun.top] [--base /graft-examples/]
//
// Run `npm install` and `npm run build` (the Vite apps and the React host) first.
import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = dirname(fileURLToPath(import.meta.url));
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const out = resolve(arg("--out", "_site"));
const runtime = arg("--runtime", "https://{app}.graftrun.top");
if (!runtime.includes("{app}")) throw new Error("--runtime must contain {app}");

const exists = (p) => stat(p).then(() => true, () => false);
const copy = async (rel) => {
  const from = join(repo, rel);
  if (!(await exists(from))) throw new Error(rel + " is missing: build it first");
  await cp(from, join(out, rel), { recursive: true });
};

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const p of ["protocol", "host", "app", "pack", "devtools"]) await copy("node_modules/@graftweb/" + p + "/dist");
for (const e of ["host", "element", "erp", "check", "apps/vanilla-notes", "apps/plain-shop", "apps/mpa-handbook", "apps/side-inbox"]) await copy(e);
await copy("apps/vite-orders/dist");
await copy("apps/react-tasks/dist");
// The React host is built: its dist/ is the page (server.mjs serves it the same way).
await cp(join(repo, "react-host/dist"), join(out, "react-host"), { recursive: true });

// The pages' runtime origin: the public one instead of the local test server's.
async function rewrite(rel, from, to) {
  const p = join(out, rel);
  const s = await readFile(p, "utf8");
  if (!s.includes(from)) throw new Error(rel + ": the runtime origin to replace was not found");
  await writeFile(p, s.replace(from, to));
}
for (const rel of ["host/main.js", "element/main.js", "erp/main.js", "check/check.js"]) {
  await rewrite(rel, 'location.protocol + "//{app}." + location.host', JSON.stringify(runtime));
}
await rewrite("react-host/index.html", '<meta name="graft-runtime" content="{app}.localhost">', `<meta name="graft-runtime" content="${runtime}">`);

// The route binding host owns every URL below it, so its assets are at absolute URLs: built again for the site's
// path (--base, by default the GitHub Pages path), into the site. GitHub Pages has no fallback but 404.html: the
// host page is the site's 404 page, so that a reload or a link to a bound path opens it.
const base = arg("--base", "/graft-examples/");
execFileSync("npx", ["vite", "build", "--outDir", join(out, "route-host"), "--emptyOutDir"], {
  cwd: join(repo, "route-host"),
  env: { ...process.env, ROUTE_HOST_BASE: base + "route-host/" },
  stdio: "inherit",
});
await rewrite("route-host/index.html", '<meta name="graft-runtime" content="{app}.localhost">', `<meta name="graft-runtime" content="${runtime}">`);
await cp(join(out, "route-host/index.html"), join(out, "404.html"));

await writeFile(join(out, ".nojekyll"), "");
await writeFile(
  join(out, "index.html"),
  `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Graft demos</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:2rem auto;max-width:42rem;padding:0 1rem}code{font-size:90%}</style></head>
<body>
<h1>Graft</h1>
<p>Sandboxed apps in a host page: each app is a package of files loaded into an iframe on a runtime origin of its own,
talking to the host through methods and events, keeping its data in the host's storage.</p>
<ul>
  <li><a href="host/">Host demo</a>: two apps, host methods, events, hibernation, diagnostics.</li>
  <li><a href="react-host/">React host demo</a>: a React host and a React app, with the React bindings.</li>
  <li><a href="route-host/">Route binding demo</a>: apps whose routes are the host page's URL: back, forward, reload and links work.</li>
  <li><a href="element/">&lt;graft-app&gt; demo</a>: an app instance as a custom element, without a framework.</li>
  <li><a href="erp/">ERP demo</a>: an app generated, packed, previewed as a draft and published in the browser.</li>
  <li><a href="check/">Browser check</a>: runs Graft's probes in your browser; copy the JSON and send it back.</li>
</ul>
<p>Runtime origin: <code>${runtime}</code>. Source: <a href="https://github.com/graftweb/graft-examples">github.com/graftweb/graft-examples</a>.
Graft: <a href="https://github.com/graftweb/graft">github.com/graftweb/graft</a>.</p>
</body>
</html>
`,
);
console.log("demo site in " + out + " (runtime " + runtime + ")");
