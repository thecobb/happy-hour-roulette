import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CATALOG_URL = "https://5pm.nyc/bars.json";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, "public/data/5pm-bars.json");
const temporary = `${output}.tmp`;

const response = await fetch(CATALOG_URL, {
  headers: {
    accept: "application/json",
    "user-agent": "HappyHourRoulette/2.0",
  },
});

if (!response.ok) {
  throw new Error(`Catalog refresh failed with HTTP ${response.status}`);
}

const rows = await response.json();
if (!Array.isArray(rows) || rows.length < 1000) {
  throw new Error("Catalog refresh returned an unexpectedly small dataset");
}
if (
  rows.some(
    (row) =>
      typeof row !== "object" ||
      typeof row.name !== "string" ||
      typeof row.neighborhood !== "string",
  )
) {
  throw new Error("Catalog refresh returned malformed venue records");
}

await mkdir(dirname(output), { recursive: true });
await writeFile(temporary, `${JSON.stringify(rows)}\n`, "utf8");
await rename(temporary, output);
console.log(`Saved ${rows.length.toLocaleString()} venues to ${output}`);
