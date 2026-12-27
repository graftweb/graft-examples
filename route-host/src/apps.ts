import type { GraftHost } from "@graftweb/host";

// The three apps are plain files in this repository (apps/…); the host installs them from their files.
const APPS = {
  "dev.graft.example.shop": { dir: "plain-shop", files: ["graft.json", "index.html", "shop.js", "style.css"] },
  "dev.graft.example.handbook": {
    dir: "mpa-handbook",
    files: ["graft.json", "index.html", "guide/install.html", "guide/usage.html", "search.html", "style.css", "where.js"],
  },
  "dev.graft.example.inbox": { dir: "side-inbox", files: ["graft.json", "index.html", "inbox.js"] },
} as const;

// The router's paths are below the page's own path; host URLs (and so the bindings' paths) include it.
export const basename = import.meta.env.BASE_URL.replace(/\/$/, "");

export const SHOP = "dev.graft.example.shop";
export const HANDBOOK = "dev.graft.example.handbook";
export const INBOX = "dev.graft.example.inbox";

export async function installApps(host: GraftHost, base: string): Promise<string[]> {
  return Promise.all(
    Object.values(APPS).map(async ({ dir, files }) => {
      const entries = await Promise.all(
        files.map(async (f) => {
          const res = await fetch(new URL("apps/" + dir + "/" + f, base));
          if (!res.ok) throw new Error(dir + "/" + f + ": " + res.status);
          return [f, await res.text()] as const;
        }),
      );
      return (await host.apps.install({ files: Object.fromEntries(entries) })).appId;
    }),
  );
}
