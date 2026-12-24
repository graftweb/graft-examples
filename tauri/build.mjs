// Builds the frontend into dist/: the page, its script (the host SDK and @graftweb/host-tauri, bundled from
// node_modules), and the app SDK of @graftweb/runtime at /__graft/sdk/, which the graft:// protocol serves to apps.
// Run `npm install` at the repository root first.
import { siteDir } from "@graftweb/runtime/node";
import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
await rm(here("./dist"), { recursive: true, force: true });
await mkdir(here("./dist"), { recursive: true });
await build({ entryPoints: [here("./src/main.ts")], bundle: true, format: "esm", target: "es2022", outfile: here("./dist/main.js") });
await writeFile(here("./dist/index.html"), await readFile(here("./src/index.html")));
await cp(join(siteDir(), "__graft/sdk"), here("./dist/__graft/sdk"), { recursive: true });
console.log("tauri/dist built");
