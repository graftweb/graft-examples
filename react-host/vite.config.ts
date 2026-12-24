import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./", // served at /react-host/ (server.mjs, the demo site)
  build: { target: "es2022" },
  plugins: [react()],
});
