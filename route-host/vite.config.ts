import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Absolute: the page is served for every URL below it (the bound paths), so relative asset URLs would not resolve.
  // build-site.mjs builds it again for the demo site's path.
  base: process.env.ROUTE_HOST_BASE ?? "/route-host/",
  build: { target: "es2022" },
  plugins: [react()],
});
