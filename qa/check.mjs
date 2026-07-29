/**
 * Проверка собранного файла: три способа открытия, шесть ширин, механика.
 *
 *   node qa/check.mjs [url]
 *
 * Падает с ненулевым кодом при горизонтальном скролле, битом якоре,
 * незагруженной картинке, ошибке в консоли или сломанной корзине/форме.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const URL = process.argv[2] ?? "file:///home/user/Keke-luv/dist/index.html";
const OUT = "qa/screens2";
const WIDTHS = [320, 375, 768, 1024, 1440, 1920];
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const problems = [];

const scrollAll = (page) =>
  page.evaluate(async () => {
    // Плавный скролл ломает обход: цель меняется быстрее, чем страница
    // доезжает. На время проверки выключаем его.
    const prev = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";
    const step = window.innerHeight * 0.7;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 130));
    }
    window.scrollTo(0, 0);
    // Даём доиграть переходам появления, иначе замер поймает середину.
    await new Promise((r) => setTimeout(r, 900));
    document.documentElement.style.scrollBehavior = prev;
  });

for (const width of WIDTHS) {
  const ctx = await browser.newContext({
    viewport: { width, height: width < 768 ? 780 : 900 },
    locale: "ru-RU",
    isMobile: width < 768,
    hasTouch: width < 768,
    offline: URL.startsWith("file://"),
  });
  const page = await ctx.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`[${width}] консоль: ${m.text().slice(0, 100)}`);
  });
  page.on("pageerror", (e) => problems.push(`[${width}] JS: ${e.message.slice(0, 100)}`));

  await page.goto(URL, { waitUntil: "load" });
  await page.waitForTimeout(500);

  const over = await page.evaluate(() => {
    const d = document.documentElement;
    const guilty = [];
    if (d.scrollWidth > d.clientWidth + 1) {
      const clipped = (el) => {
        let n = el.parentElement;
        while (n && n !== document.body) {
          if (/hidden|clip|auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
          n = n.parentElement;
        }
        return false;
      };
      for (const el of document.querySelectorAll("body *")) {
        const r = el.getBoundingClientRect();
        if (!r.width || getComputedStyle(el).position === "fixed") continue;
        if (r.right > d.clientWidth + 1 && !clipped(el)) {
          guilty.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`);
        }
      }
    }
    return { sw: d.scrollWidth, cw: d.clientWidth, guilty: guilty.slice(0, 4) };
  });
  if (over.sw > over.cw + 1) {
    problems.push(`[${width}] горизонтальный скролл ${over.sw}>${over.cw}: ${over.guilty.join(", ")}`);
  }

  await page.screenshot({ path: `${OUT}/${width}-top.png` });
  await scrollAll(page);

  const imgs = await page.evaluate(() => {
    const all = [...document.images];
    return {
      total: all.length,
      broken: all.filter((i) => i.complete && i.naturalWidth === 0).length,
      noAlt: all.filter((i) => i.getAttribute("alt") === null).length,
    };
  });
  if (imgs.broken) problems.push(`[${width}] не загрузилось картинок: ${imgs.broken}`);

  // Пустые экраны — то, из-за чего первая версия и не работала.
  const hidden = await page.evaluate(
    () =>
      [...document.querySelectorAll(".reveal")].filter(
        (el) => getComputedStyle(el).opacity !== "1",
      ).length,
  );
  if (hidden) problems.push(`[${width}] блоков осталось невидимыми: ${hidden}`);
  if (imgs.noAlt) problems.push(`[${width}] картинок без alt: ${imgs.noAlt}`);

  await page.screenshot({ path: `${OUT}/${width}-full.png`, fullPage: true });
  const h = await page.evaluate(() => document.body.scrollHeight);
  console.log(`✓ ${String(width).padStart(4)}px  высота ${h}px  картинок ${imgs.total}`);
  await ctx.close();
}

// ------------------------------------------------------------- механика --
{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "ru-RU",
    reducedMotion: "reduce",
    offline: URL.startsWith("file://"),
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`[func] JS: ${e.message.slice(0, 100)}`));
  await page.goto(URL, { waitUntil: "load" });
  await page.waitForTimeout(400);

  const anchors = await page.evaluate(() =>
    [...document.querySelectorAll('a[href^="#"]')]
      .map((a) => a.getAttribute("href"))
      .filter((h, i, arr) => h && h !== "#" && arr.indexOf(h) === i)
      .map((h) => ({ h, ok: !!document.querySelector(h) })),
  );
  anchors.filter((a) => !a.ok).forEach((a) => problems.push(`[func] битый якорь ${a.h}`));
  console.log(`✓ якорей: ${anchors.length}, все ведут в существующие блоки`);

  // Фильтр меню
  const all = await page.locator(".item:not([hidden])").count();
  await page.getByRole("button", { name: "ягоды", exact: true }).click();
  await page.waitForTimeout(250);
  const berry = await page.locator(".item:not([hidden])").count();
  if (!(berry > 0 && berry < all)) problems.push(`[func] фильтр: было ${all}, стало ${berry}`);
  await page.getByRole("button", { name: "всё меню" }).click();
  await page.waitForTimeout(200);
  console.log(`✓ меню: ${all} позиций, фильтр «ягоды» → ${berry}`);

  // Раскрытие строки
  await page.locator(".item__row").first().click();
  await page.waitForTimeout(400);
  const expanded = await page.locator(".item__row").first().getAttribute("aria-expanded");
  if (expanded !== "true") problems.push("[func] строка меню не раскрылась");

  // Корзина
  await page.locator(".item__add").first().click();
  await page.waitForTimeout(400);
  const onScreen = await page.locator("#cart.is-on").count();
  if (!onScreen) problems.push("[func] корзина не появилась");
  const sum = await page.locator("#cart-sum").textContent();
  await page.locator("#cart-toggle").click();
  await page.waitForTimeout(400);
  const rows = await page.locator("#cart-items li").count();
  if (rows !== 1) problems.push(`[func] в корзине строк: ${rows}, ожидалась 1`);
  await page.screenshot({ path: `${OUT}/cart.png` });
  console.log(`✓ корзина: появилась, сумма ${sum}, позиций ${rows}`);

  // Набор
  await page.locator('.size[data-size="24"]').click();
  await page.waitForTimeout(250);
  const setPrice = await page.locator("#set-price").textContent();
  console.log(`✓ набор на 24: ${setPrice}`);

  // Отзывы
  const first = await page.locator("#review-text").textContent();
  await page.locator("#review-next").click();
  await page.waitForTimeout(450);
  const second = await page.locator("#review-text").textContent();
  if (first === second) problems.push("[func] отзывы не переключаются");
  console.log("✓ отзывы переключаются");

  // Форма: пустая отправка
  await page.locator("#order").scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.locator('#order-form button[type="submit"]').click();
  await page.waitForTimeout(250);
  const errs = await page.evaluate(
    () => [...document.querySelectorAll("#order-form .err")].filter((e) => e.textContent.trim()).length,
  );
  if (errs < 3) problems.push(`[func] валидация: ошибок ${errs}, ожидалось 3`);

  // Форма: заполненная
  await page.fill('[name="name"]', "Анна");
  await page.fill('[name="phone"]', "+7 916 555-11-22");
  await page.fill('[name="address"]', "Большая Новодмитровская, 36");
  await page.locator('#order-form button[type="submit"]').click();
  await page.waitForTimeout(600);
  const shown = await page.locator("#order-result").isVisible();
  const msg = await page.locator("#result-msg").textContent();
  if (!shown || !msg.includes("Анна")) problems.push("[func] форма не собрала заказ");
  await page.screenshot({ path: `${OUT}/form.png` });
  console.log(`✓ форма: ${errs} ошибки на пустой, заказ собран (${msg.split("\\n").length} строк)`);

  // Семантика
  const sem = await page.evaluate(() => {
    const levels = [...document.querySelectorAll("h1,h2,h3,h4")].map((h) => +h.tagName[1]);
    let jumps = 0;
    for (let i = 1; i < levels.length; i += 1) if (levels[i] - levels[i - 1] > 1) jumps += 1;
    return { h1: document.querySelectorAll("h1").length, jumps, lang: document.documentElement.lang };
  });
  if (sem.h1 !== 1) problems.push(`[a11y] h1: ${sem.h1}`);
  if (sem.jumps) problems.push(`[a11y] разрывов в заголовках: ${sem.jumps}`);
  if (sem.lang !== "ru") problems.push(`[a11y] lang="${sem.lang}"`);
  console.log(`✓ семантика: h1=${sem.h1}, разрывов ${sem.jumps}, lang=${sem.lang}`);

  await ctx.close();
}

await browser.close();

console.log("\n" + "─".repeat(58));
if (!problems.length) console.log("Проблем не найдено.");
else {
  console.log(`Найдено проблем: ${problems.length}`);
  problems.forEach((p) => console.log("  • " + p));
  process.exitCode = 1;
}
