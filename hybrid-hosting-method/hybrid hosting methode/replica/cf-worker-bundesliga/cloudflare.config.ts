import { defineConfig } from "wrangler";

export default defineConfig({
  name: "bundesliga-hybrid-worker",
  main: "./src/index.js",
  compatibility_date: "2026-12-22",
});