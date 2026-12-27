// Builds what the scenarios load (the Vite apps and the React host), once.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export default function globalSetup() {
  if (process.env.GRAFT_E2E_BASE) return;
  for (const [rel, built] of [["apps/vite-orders/", "dist/files.json"], ["apps/react-tasks/", "dist/tasks.graft"], ["react-host/", "dist/index.html"], ["route-host/", "dist/index.html"]]) {
    const dir = fileURLToPath(new URL("../" + rel, import.meta.url));
    if (!existsSync(dir + built)) execSync("npm run build", { cwd: dir, stdio: "inherit" });
  }
}
