/**
 * Прогон Lighthouse по продакшен-сборке.
 *
 *   npx next build && npx next start -p 3111
 *   node qa/lighthouse.mjs [url] [mobile|desktop]
 */
import { launch } from "chrome-launcher";
import lighthouse from "lighthouse";
import { mkdirSync, writeFileSync } from "node:fs";

const URL = process.argv[2] ?? "http://localhost:3111/";
const MODE = process.argv[3] ?? "mobile";
const OUT = "qa/screens";
mkdirSync(OUT, { recursive: true });

const chrome = await launch({
  chromePath: "/opt/pw-browsers/chromium",
  chromeFlags: ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage"],
});

const desktop = {
  formFactor: "desktop",
  screenEmulation: { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false },
  throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 },
};

const result = await lighthouse(
  URL,
  { port: chrome.port, output: "json", logLevel: "error" },
  {
    extends: "lighthouse:default",
    settings: {
      locale: "ru",
      ...(MODE === "desktop" ? desktop : {}),
    },
  },
);

await chrome.kill();

const { categories, audits } = result.lhr;
const score = (id) => Math.round((categories[id]?.score ?? 0) * 100);

const scores = {
  performance: score("performance"),
  accessibility: score("accessibility"),
  "best-practices": score("best-practices"),
  seo: score("seo"),
};

console.log(`\nLighthouse · ${MODE} · ${URL}`);
console.log("─".repeat(52));
for (const [name, value] of Object.entries(scores)) {
  console.log(`${name.padEnd(16)} ${String(value).padStart(3)}`);
}

console.log("\nМетрики:");
for (const id of [
  "first-contentful-paint",
  "largest-contentful-paint",
  "total-blocking-time",
  "cumulative-layout-shift",
  "speed-index",
]) {
  const a = audits[id];
  if (a) console.log(`  ${a.title.padEnd(34)} ${a.displayValue ?? "—"}`);
}

const failed = Object.values(audits).filter(
  (a) =>
    a.score !== null &&
    a.score < 1 &&
    a.scoreDisplayMode !== "informative" &&
    a.scoreDisplayMode !== "notApplicable",
);

if (failed.length) {
  console.log(`\nЗамечания (${failed.length}):`);
  for (const a of failed.sort((x, y) => x.score - y.score)) {
    const detail = a.displayValue ? ` — ${a.displayValue}` : "";
    console.log(`  · [${Math.round(a.score * 100)}] ${a.title}${detail}`);
  }
}

writeFileSync(`${OUT}/lighthouse-${MODE}.json`, JSON.stringify(result.lhr, null, 1));
console.log(`\nОтчёт: ${OUT}/lighthouse-${MODE}.json`);
