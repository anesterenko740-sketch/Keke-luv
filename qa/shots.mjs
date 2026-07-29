/**
 * Снимает сайт на всех контрольных ширинах и проверяет базовую механику:
 * ссылки, кнопки, корзину и форму заказа.
 *
 *   node qa/shots.mjs [url]
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const URL = process.argv[2] ?? "http://localhost:3111/";
const EXEC = "/opt/pw-browsers/chromium";
const OUT = "qa/screens";
const WIDTHS = [320, 375, 768, 1024, 1440, 1920];

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: EXEC });
const problems = [];
const log = (...args) => console.log(...args);

for (const width of WIDTHS) {
  const context = await browser.newContext({
    viewport: { width, height: width < 768 ? 780 : 900 },
    deviceScaleFactor: 1,
    locale: "ru-RU",
    isMobile: width < 768,
    hasTouch: width < 768,
  });
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`[${width}] console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => problems.push(`[${width}] pageerror: ${err.message}`));

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);

  // Горизонтальное переполнение — самый частый дефект адаптива.
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const guilty = [];
    if (doc.scrollWidth > doc.clientWidth + 1) {
      for (const el of document.querySelectorAll("body *")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        if (r.right > doc.clientWidth + 1 || r.left < -1) {
          const style = getComputedStyle(el);
          if (style.position === "fixed") continue;
          guilty.push(
            `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} → ${Math.round(r.left)}..${Math.round(r.right)}`,
          );
        }
      }
    }
    return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, guilty: guilty.slice(0, 6) };
  });
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    problems.push(
      `[${width}] горизонтальный скролл ${overflow.scrollWidth}>${overflow.clientWidth}: ${overflow.guilty.join(" | ")}`,
    );
  }

  await page.screenshot({ path: `${OUT}/${width}-top.png` });

  // Полная страница со всеми появившимися блоками.
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 130));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 350));
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${width}-full.png`, fullPage: true });

  log(`✓ ${width}px  высота ${await page.evaluate(() => document.body.scrollHeight)}px`);
  await context.close();
}

// ---------------------------------------------------------------- механика
{
  // Для функциональных проверок отключаем инерционный скролл: иначе
  // страница «уезжает» под курсором и клики становятся недетерминированными.
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "ru-RU",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.on("pageerror", (err) => problems.push(`[func] pageerror: ${err.message}`));
  await page.goto(URL, { waitUntil: "networkidle" });

  // 1. Все якоря ведут в существующие секции.
  const anchors = await page.evaluate(() =>
    [...document.querySelectorAll('a[href^="#"]')]
      .map((a) => a.getAttribute("href"))
      .filter((h) => h && h !== "#")
      .filter((h, i, arr) => arr.indexOf(h) === i)
      .map((h) => ({ href: h, ok: Boolean(document.querySelector(h)) })),
  );
  for (const a of anchors) if (!a.ok) problems.push(`[func] битый якорь ${a.href}`);
  log(`✓ якорей проверено: ${anchors.length}`);

  // 2. Внешние ссылки имеют rel/target.
  const external = await page.evaluate(() =>
    [...document.querySelectorAll('a[href^="http"]')].map((a) => ({
      href: a.href,
      rel: a.rel,
      target: a.target,
    })),
  );
  for (const link of external) {
    if (link.target === "_blank" && !link.rel.includes("noreferrer")) {
      problems.push(`[func] внешняя ссылка без rel=noreferrer: ${link.href}`);
    }
  }

  // 3. Фильтры каталога.
  await page.locator("#catalog").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const allCount = await page.locator("#catalog ul li").count();
  await page.getByRole("button", { name: "Ягодные" }).click();
  await page.waitForTimeout(300);
  const berryCount = await page.locator("#catalog ul li").count();
  if (!(berryCount > 0 && berryCount < allCount)) {
    problems.push(`[func] фильтр не сработал: было ${allCount}, стало ${berryCount}`);
  }
  await page.getByRole("button", { name: "Все девять" }).click();
  await page.waitForTimeout(300);
  log(`✓ каталог: ${allCount} карточек, фильтр «Ягодные» → ${berryCount}`);

  // 4. Добавление в корзину и открытие ящика.
  await page.locator('#catalog button[aria-label^="Добавить"]').first().click();
  await page.waitForTimeout(500);
  await page.locator('header button[aria-label^="Корзина"]').click();
  await page.waitForTimeout(600);
  const drawerVisible = await page.getByRole("dialog").isVisible();
  if (!drawerVisible) problems.push("[func] корзина не открылась");
  await page.screenshot({ path: `${OUT}/cart.png` });
  await page.getByRole("button", { name: "Закрыть корзину" }).click();
  await page.waitForTimeout(500);
  log(`✓ корзина открывается и закрывается`);

  // 5. Валидация формы: пустая отправка должна показать ошибки.
  await page.locator("#order").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Оформить заказ" }).click();
  await page.waitForTimeout(300);
  const alerts = await page.locator("#order [role=alert]").count();
  if (alerts < 3) problems.push(`[func] валидация формы: ошибок ${alerts}, ожидалось 3`);

  // 6. Успешная отправка.
  await page.fill("#order-name", "Анна");
  await page.fill("#order-phone", "+7 916 555-11-22");
  await page.fill("#order-address", "Большая Новодмитровская, 36");
  await page.getByRole("button", { name: "Оформить заказ" }).click();
  await page.waitForTimeout(1200);
  const done = await page.getByText("Приняли").isVisible().catch(() => false);
  // В статической сборке бэкенда нет — там правильным исходом будет
  // запасной сценарий с телефоном и Telegram, а не мнимый успех.
  const fallback = await page
    .getByText("Не получилось отправить заявку")
    .isVisible()
    .catch(() => false);
  if (!done && !fallback) {
    problems.push("[func] форма не показала ни успех, ни запасной сценарий");
  }
  await page.screenshot({ path: `${OUT}/form-done.png` });
  log(
    `✓ форма: валидация ${alerts} ошибок, отправка → ${done ? "принято сервером" : fallback ? "запасной сценарий (бэкенда нет)" : "НИЧЕГО"}`,
  );

  // 7. Заголовки и alt.
  const semantics = await page.evaluate(() => {
    const h1 = document.querySelectorAll("h1").length;
    const imgs = [...document.querySelectorAll("img")];
    const noAlt = imgs.filter((i) => i.getAttribute("alt") === null).length;
    const levels = [...document.querySelectorAll("h1,h2,h3,h4")].map((h) =>
      Number(h.tagName[1]),
    );
    let jumps = 0;
    for (let i = 1; i < levels.length; i += 1) {
      if (levels[i] - levels[i - 1] > 1) jumps += 1;
    }
    return { h1, images: imgs.length, noAlt, jumps };
  });
  if (semantics.h1 !== 1) problems.push(`[a11y] h1 на странице: ${semantics.h1}`);
  if (semantics.noAlt > 0) problems.push(`[a11y] изображений без alt: ${semantics.noAlt}`);
  if (semantics.jumps > 0) problems.push(`[a11y] разрывов в иерархии заголовков: ${semantics.jumps}`);
  log(`✓ семантика: h1=${semantics.h1}, img=${semantics.images}, без alt=${semantics.noAlt}, разрывов=${semantics.jumps}`);

  await context.close();
}

await browser.close();

console.log("\n" + "─".repeat(60));
if (problems.length === 0) {
  console.log("Проблем не найдено.");
} else {
  console.log(`Найдено проблем: ${problems.length}`);
  for (const p of problems) console.log(" • " + p);
  process.exitCode = 1;
}
