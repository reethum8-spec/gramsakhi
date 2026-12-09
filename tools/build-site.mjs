import { copyFileSync, cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const paths = new Set(["client", "server", ".openai"]);
for (const name of paths) {
  rmSync(`dist/${name}`, { recursive: true, force: true });
  mkdirSync(`dist/${name}`);
}
for (const name of readdirSync("dist")) {
  if (!paths.has(name)) cpSync(`dist/${name}`, `dist/client/${name}`, { recursive: true });
}
copyFileSync("worker/index.mjs", "dist/server/index.js");
copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
writeFileSync("dist/server/wrangler.json", JSON.stringify({
  main: "index.js",
  compatibility_date: "2026-11-27",
  assets: { directory: "../client", binding: "ASSETS", run_worker_first: ["/api/*"] },
}) + "\n");
