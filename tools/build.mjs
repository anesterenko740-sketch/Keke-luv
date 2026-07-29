/**
 * Сборка сайта в один самодостаточный файл.
 *
 *   node tools/build.mjs
 *
 * На выходе `dist/index.html`: шрифты и фотографии лежат внутри в base64,
 * внешних запросов нет ни одного. Файл работает при открытии двойным
 * кликом, из подпапки и с любого хостинга — ломать нечего.
 */
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { minify } from "terser";
import { minify as minifyCss } from "csso";

import { renderPage } from "../site/page.mjs";
import { BRAND, MENU, REVIEWS } from "../site/content.mjs";

const SRC = "assets/render";
const OUT = "dist";

/** Ширина кадра в вёрстке × 2 для плотных экранов, но без фанатизма. */
const SLOTS = {
  hero: { w: 1000, q: 70 },
  break: { w: 820, q: 71 },
  box: { w: 680, q: 71 },
  "step/dough": { w: 680, q: 71 },
  "step/chocolate": { w: 680, q: 71 },
  "step/tray": { w: 680, q: 71 },
};
for (const item of MENU) SLOTS[`menu/${item.slug}`] = { w: 340, q: 72 };

const cache = new Map();

async function encode(name) {
  if (cache.has(name)) return cache.get(name);
  const src = path.join(SRC, `${name}.jpg`);
  if (!existsSync(src)) throw new Error(`нет исходника ${src} — сначала tools/render/build_v2.py`);
  const slot = SLOTS[name] || { w: 900, q: 74 };
  const buf = await sharp(src)
    .resize({ width: slot.w, withoutEnlargement: true })
    .webp({ quality: slot.q, effort: 6 })
    .toBuffer();
  const meta = await sharp(buf).metadata();
  const entry = {
    uri: `data:image/webp;base64,${buf.toString("base64")}`,
    w: meta.width,
    h: meta.height,
    bytes: buf.length,
  };
  cache.set(name, entry);
  return entry;
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

async function main() {
  // Прогреваем кэш заранее: renderPage синхронный.
  const names = Object.keys(SLOTS);
  for (const name of names) await encode(name);

  const img = (name, opts = {}) => {
    const e = cache.get(name);
    if (!e) throw new Error(`кадр ${name} не подготовлен`);
    const attrs = [
      `src="${e.uri}"`,
      `alt="${esc(opts.alt ?? "")}"`,
      `width="${e.w}"`,
      `height="${e.h}"`,
      opts.lazy ? 'loading="lazy" decoding="async"' : 'decoding="async"',
      opts.priority ? 'fetchpriority="high"' : "",
    ].filter(Boolean);
    return `<img ${attrs.join(" ")}>`;
  };

  const fonts = [
    ["Lora", 600, "lora-600"],
    ["Onest", 400, "onest-400"],
    ["Onest", 700, "onest-700"],
  ];
  let fontCss = "";
  let fontBytes = 0;
  for (const [family, weight, file] of fonts) {
    const p = path.join("assets/fonts", `${file}.woff2`);
    const buf = await readFile(p);
    fontBytes += buf.length;
    fontCss +=
      `@font-face{font-family:${family};font-style:normal;font-weight:${weight};` +
      `font-display:swap;src:url(data:font/woff2;base64,${buf.toString("base64")}) format("woff2")}`;
  }

  // Кадры меню отдаём переменными: один base64 на позицию вместо двух
  // одинаковых вставок в разметке.
  const menuVars = MENU.map((m) => `--i-${m.slug}:url(${cache.get(`menu/${m.slug}`).uri})`).join(";");

  const rawCss = await readFile("site/styles.css", "utf8");
  const css = fontCss + minifyCss(rawCss).css;
  // Картинки меню — почти двести килобайт. В <head> они задерживали бы
  // первую отрисовку, поэтому уезжают в конец документа.
  const lateCss = `:root{${menuVars}}`;
  const rawJs = await readFile("site/app.js", "utf8");
  const js = (await minify(rawJs, { compress: true, mangle: true })).code;

  const boot = {
    prices: Object.fromEntries(MENU.map((m) => [m.slug, m.price])),
    names: Object.fromEntries(MENU.map((m) => [m.slug, m.name])),
    assortment: [
      "classic", "double", "caramel", "raspberry", "pistachio",
      "oreo", "velvet", "white", "matcha",
    ],
    reviews: REVIEWS,
    batches: BRAND.batches,
    freeFrom: BRAND.freeFrom,
    deliveryPrice: BRAND.deliveryPrice,
    weight: BRAND.weight,
    telegram: BRAND.telegram,
    phone: BRAND.phone,
    phoneHref: BRAND.phoneHref,
  };

  const html = renderPage({ img, css, lateCss, js, boot });

  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, "index.html"), html, "utf8");

  // Мелочи для поисковиков — по желанию заливаются рядом.
  await writeFile(
    path.join(OUT, "robots.txt"),
    `User-agent: *\nAllow: /\nSitemap: ${BRAND.url}/sitemap.xml\n`,
  );
  await writeFile(
    path.join(OUT, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
      `<url><loc>${BRAND.url}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>` +
      `</urlset>\n`,
  );

  const size = (await stat(path.join(OUT, "index.html"))).size;
  const imgBytes = [...cache.values()].reduce((s, e) => s + e.bytes, 0);
  console.log(`  шрифты      ${(fontBytes / 1024).toFixed(0)} КБ`);
  console.log(`  фотографии  ${(imgBytes / 1024).toFixed(0)} КБ (${cache.size} шт.)`);
  console.log(`  разметка    ${((html.length - imgBytes * 1.37 - fontBytes * 1.37) / 1024).toFixed(0)} КБ`);
  console.log(`\nГотово: ${OUT}/index.html — ${(size / 1024 / 1024).toFixed(2)} МБ`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
