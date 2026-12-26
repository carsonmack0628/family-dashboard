import { copyFile, mkdir, rm, stat } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = resolve(root, "dist");
// Publish only the same runtime files that the existing dashboard uses.
const files = [
  "index.html", "styles.css", "app.js", "config.js", "database.js",
  "weather.js", "sw.js", "manifest.webmanifest", "favicon.png",
  "favicon-dark.png", "icons/apple-touch-icon.png", "icons/icon-192.png",
  "icons/icon-512.png"
];
for (const file of files) {
  if (!(await stat(resolve(root, file))).isFile()) throw Error("Missing runtime asset: " + file);
}
await rm(dist, { recursive: true, force: true });
for (const file of files) {
  const destination = resolve(dist, file);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(resolve(root, file), destination);
}
console.log("HomeWell: staged " + files.length + " static assets for Cloudflare.");
