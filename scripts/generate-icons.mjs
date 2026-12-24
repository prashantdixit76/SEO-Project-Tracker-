/**
 * Writes the binary favicon/app-icon files into public/ from the base64
 * assets in icon-assets.json. The GitHub connector snapshot push only
 * supports UTF-8 text, so the icon binaries are stored encoded and
 * materialised at build time (prebuild) — locally and on Vercel alike.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const assets = JSON.parse(
  readFileSync(path.join(root, "scripts", "icon-assets.json"), "utf8")
);
mkdirSync(path.join(root, "public"), { recursive: true });
for (const [name, b64] of Object.entries(assets)) {
  writeFileSync(path.join(root, "public", name), Buffer.from(b64, "base64"));
}
console.log(`Generated ${Object.keys(assets).length} icon files in public/`);
