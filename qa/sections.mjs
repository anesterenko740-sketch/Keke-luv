/** Скриншот каждой секции в отдельности — для дизайн-ревью. */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const URL = process.argv[2] ?? "http://localhost:3111/";
const WIDTH = Number(process.argv[3] ?? 1440);
const OUT = "qa/screens/sections";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (
  await browser.newContext({
    viewport: { width: WIDTH, height: 900 },
    locale: "ru-RU",
    reducedMotion: "reduce",
  })
).newPage();

await page.goto(URL, { waitUntil: "load" });
await page.waitForTimeout(1500);

const ids = ["top", "taste", "reasons", "catalog", "numbers", "process", "sets", "reviews", "faq", "order", "contacts"];

for (const id of ids) {
  const el = page.locator(`#${id}`);
  if ((await el.count()) === 0) continue;
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await el.screenshot({ path: `${OUT}/${WIDTH}-${id}.png` });
  const box = await el.boundingBox();
  console.log(`${id.padEnd(10)} ${Math.round(box?.height ?? 0)}px`);
}

await browser.close();
