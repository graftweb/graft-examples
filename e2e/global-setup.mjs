// Builds the Vite example app the host scenarios install (apps/vite-orders), once.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export default function globalSetup() {
  if (process.env.GRAFT_E2E_BASE) return;
  const dir = fileURLToPath(new URL("../apps/vite-orders/", import.meta.url));
  if (existsSync(dir + "dist/files.json")) return;
  execSync("npm run build", { cwd: dir, stdio: "inherit" });
}
