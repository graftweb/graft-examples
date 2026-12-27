// Builds the frontend into dist/: the page, its script (the host SDK and @graftweb/host-tauri, bundled from
// node_modules), and the app SDK of @graftweb/runtime at /__graft/sdk/, with its history.js and early.js at /__graft/,
// which the graft protocol serves to apps.
// Run `npm install` at the repository root first. With GRAFT_SRC=<a built checkout of graftweb/graft>, the packages
// come from that checkout instead (tauri/run.sh does the same for the Rust plugin).
import { siteDir as releasedSite } from "@graftweb/runtime/node";
import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const src = process.env.GRAFT_SRC ? resolve(process.env.GRAFT_SRC) : undefined;
// Every @graftweb/* import resolves from the checkout's root, through its workspace packages and their exports.
const fromSrc = {
  name: "graft-src",
  setup(b) {
    b.onResolve({ filter: /^@graftweb\// }, (a) =>
      a.pluginData === "graft-src" ? undefined : b.resolve(a.path, { kind: a.kind, resolveDir: src, pluginData: "graft-src" }));
  },
};
const siteDir = () => (src ? join(src, "packages/runtime/dist/site") : releasedSite());
await rm(here("./dist"), { recursive: true, force: true });
await mkdir(here("./dist"), { recursive: true });
await build({ entryPoints: [here("./src/main.ts")], bundle: true, format: "esm", target: "es2022", outfile: here("./dist/main.js"), plugins: src ? [fromSrc] : [] });
await writeFile(here("./dist/index.html"), await readFile(here("./src/index.html")));
await cp(join(siteDir(), "__graft/sdk"), here("./dist/__graft/sdk"), { recursive: true });
// The scripts the graft protocol inserts into apps' documents: the history script of bindable apps, and early.js.
for (const f of ["history.js", "early.js"]) await cp(join(siteDir(), "__graft", f), here("./dist/__graft/" + f));
console.log("tauri/dist built" + (src ? " from " + src : ""));
