import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.resolve(__dirname, "../src/locales");
const locales = ["fr", "ht", "en", "es"];

const data = Object.fromEntries(
  locales.map((locale) => [
    locale,
    JSON.parse(fs.readFileSync(path.join(localesDir, `${locale}.json`), "utf8")),
  ])
);

function flattenEntries(obj, prefix = []) {
  const entries = [];
  for (const [key, value] of Object.entries(obj)) {
    const nextPath = [...prefix, key];
    if (value && typeof value === "object" && !Array.isArray(value)) {
      entries.push(...flattenEntries(value, nextPath));
    } else {
      entries.push({ path: nextPath, label: nextPath.join(" -> "), value });
    }
  }
  return entries;
}

function getByPath(obj, segments) {
  let current = obj;
  for (const segment of segments) {
    if (!current || typeof current !== "object" || !(segment in current)) {
      return undefined;
    }
    current = current[segment];
  }
  return current;
}

const frEntries = flattenEntries(data.fr);
let missingTotal = 0;

console.log(`Reference locale (fr): ${frEntries.length} keys`);

for (const locale of locales.filter((l) => l !== "fr")) {
  const missing = [];
  let identicalCount = 0;

  for (const entry of frEntries) {
    const val = getByPath(data[locale], entry.path);
    if (val === undefined || val === null || val === "") {
      missing.push(entry.label);
    } else if (val === entry.value) {
      identicalCount += 1;
    }
  }

  missingTotal += missing.length;
  console.log(
    `[${locale.toUpperCase()}] missing: ${missing.length}, identical to fr: ${identicalCount}`
  );
  if (missing.length > 0) {
    missing.slice(0, 20).forEach((key) => console.log(`  - missing: ${key}`));
  }
}

if (missingTotal > 0) {
  process.exitCode = 1;
}