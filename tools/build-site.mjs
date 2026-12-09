import { copyFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";

const paths = new Set(["client", "server", ".openai"]);
for (const name of paths) {
  rmSync(`dist/${name}`, { recursive: true, force: true });
  mkdirSync(`dist/${name}`, { recursive: true });
}
cpSync("frontend", "dist/client", { recursive: true });
copyFileSync("backend/index.mjs", "dist/server/index.js");
copyFileSync("hosting/hosting.json", "dist/.openai/hosting.json");
writeFileSync("dist/server/wrangler.json", JSON.stringify({
  main: "index.js",
  compatibility_date: "2026-11-27",
  assets: { directory: "../client", binding: "ASSETS", run_worker_first: ["/api/*"] },
}) + "\n");
