// Rewrites a static export so it works from any sub-path (e.g. a hosted demo
// page) instead of only from a domain root: asset URLs become relative and the
// Turbopack chunk loader is pointed at ./assets/.
import { readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";

// Some hosts reserve names starting with "_": serve Next's files from assets/.
const out = new URL("../out/", import.meta.url);
renameSync(new URL("_next", out), new URL("assets", out));
// pages-router manifests (_buildManifest etc.) are unused by this app-router export
for (const d of readdirSync(new URL("assets/static/", out))) {
  if (!["chunks", "media"].includes(d)) rmSync(new URL(`assets/static/${d}`, out), { recursive: true });
}
for (const f of readdirSync(out)) if (f.startsWith("_") || f.endsWith(".txt") || f === "404.html") rmSync(new URL(f, out), { recursive: true });

const file = new URL("../out/index.html", import.meta.url);
let html = readFileSync(file, "utf8");
const before = html.length;

html = html
  .replaceAll('"/_next/', '"./assets/')
  .replace(/(href|src)="\/(icon[^"]*|manifest\.webmanifest)"/g, '$1="./$2"');
html = html.replace("<head>", '<head><script>self.TURBOPACK_CHUNK_BASE_PATH="./assets/"</script>');
const search = "Olive is a calorie and macro tracker with a soft, glassy pink design. Swipe between days, watch a liquid orb show calories left, log meals by chatting with a friendly assistant or searching foods, and track protein, carbs, fat and fiber against your goals. Like a food diary or nutrition journal app.";
if (!html.includes('name="claude:search"')) html = html.replace(/(<\/title>)/, `$1<meta name="claude:search" content="${search}"/>`);

writeFileSync(file, html);
const left = (html.match(/_next\//g) || []).length;
console.log(`relativized out/index.html (${before} → ${html.length} bytes, ${left} absolute refs left)`);
