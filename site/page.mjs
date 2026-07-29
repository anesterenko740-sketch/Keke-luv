/** Генерация HTML. Строки собираются один раз на сборке — в рантайме шаблонов нет. */

import {
  APPETITE,
  BRAND,
  FAQ,
  FILTERS,
  HERO,
  MENU,
  NAV,
  PERKS,
  REASONS,
  REVIEWS,
  SETS,
  STEPS,
} from "./content.mjs";

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const money = (v) => `${v.toLocaleString("ru-RU")} ₽`.replace(/ /g, " ");

const TAG_ID = { "всё меню": "all", хит: "хит", шоколад: "шоколад", орехи: "орехи", ягоды: "ягоды" };

const ARROW =
  '<svg class="ico" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11L11 3M5 3h6v6"/></svg>';

/**
 * @param {(name: string) => string} img — вернуть готовый тег <img> для слота
 */
export function renderPage({ img, css, lateCss, js, boot }) {
  const title = `${BRAND.name} — ${BRAND.claim} с доставкой по Москве за 90 минут`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Bakery",
        "@id": `${BRAND.url}/#bakery`,
        name: BRAND.name,
        legalName: BRAND.legal,
        description: BRAND.description,
        url: BRAND.url,
        telephone: BRAND.phone,
        email: BRAND.email,
        priceRange: "₽₽",
        servesCuisine: "Десерты",
        address: {
          "@type": "PostalAddress",
          streetAddress: "Большая Новодмитровская, 36с2",
          addressLocality: "Москва",
          postalCode: "127015",
          addressCountry: "RU",
        },
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday"],
            opens: "08:00",
            closes: "21:00",
          },
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Friday", "Saturday"],
            opens: "08:00",
            closes: "23:00",
          },
          { "@type": "OpeningHoursSpecification", dayOfWeek: ["Sunday"], opens: "10:00", closes: "21:00" },
        ],
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: "5",
          reviewCount: String(REVIEWS.length),
          bestRating: "5",
        },
      },
      {
        "@type": "ItemList",
        name: "Меню печенья КУКИС",
        numberOfItems: MENU.length,
        itemListElement: MENU.map((m, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "Product",
            name: `Печенье «${m.name}»`,
            description: m.text,
            brand: { "@type": "Brand", name: BRAND.name },
            weight: { "@type": "QuantitativeValue", value: BRAND.weight, unitCode: "GRM" },
            offers: {
              "@type": "Offer",
              price: m.price,
              priceCurrency: "RUB",
              availability: "https://schema.org/InStock",
            },
          },
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ.map(([q, a]) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  };

  const nav = NAV.map(([label, href]) => `<a href="${href}">${esc(label)}</a>`).join("");

  const sheetNav = NAV.map(
    ([label, href], i) =>
      `<li><a href="${href}"><i>0${i + 1}</i>${esc(label)}</a></li>`,
  ).join("");

  const facts = HERO.facts
    .map(
      ([value, label]) =>
        `<div><dt class="num">${esc(value)}</dt><dd>${esc(label)}</dd></div>`,
    )
    .join("");

  const reasons = REASONS.map(
    (r, i) => `
      <article class="reason reveal" style="--d:${i * 0.07}s">
        <p class="reason__n num">${esc(r.n)}<i>${esc(r.unit)}</i></p>
        <h3 class="h-2">${esc(r.title)}</h3>
        <p>${esc(r.body)}</p>
      </article>`,
  ).join("");

  const chips = FILTERS.map(
    (f, i) =>
      `<button type="button" class="chip" data-tag="${esc(TAG_ID[f] || f)}" aria-pressed="${i === 0}">${esc(f)}</button>`,
  ).join("");

  const items = MENU.map(
    (m, i) => `
      <li class="item reveal" data-tags="${esc(m.tags.join(","))}" style="--d:${Math.min(i, 6) * 0.04}s">
        <button type="button" class="item__row" aria-expanded="false" aria-controls="panel-${m.slug}">
          <span class="item__thumb" style="background-image:var(--i-${m.slug})" aria-hidden="true"></span>
          <span class="item__name">
            <b>${esc(m.name)}</b>
            <span>${esc(m.note)}</span>
          </span>
          <span class="item__price num">${money(m.price)}</span>
          <span class="item__more" aria-hidden="true">+</span>
        </button>
        <div class="item__panel" id="panel-${m.slug}" data-open="false">
          <div>
            <div class="item__body">
              <span class="item__shot" style="background-image:var(--i-${m.slug})" role="img" aria-label="Печенье «${esc(m.name)}» — ${esc(m.note)}"></span>
              <div>
                <p>${esc(m.text)}</p>
                <ul class="item__inside">${m.inside.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
              </div>
              <button type="button" class="btn item__add" data-slug="${m.slug}">В корзину</button>
            </div>
          </div>
        </div>
      </li>`,
  ).join("");

  const perks = PERKS.map(
    (p, i) => `
      <article class="perk reveal" style="--d:${i * 0.06}s">
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.body)}</p>
      </article>`,
  ).join("");

  const steps = STEPS.map(
    (s) => `
      <article class="step reveal">
        <p class="step__n num">${esc(s.n)}</p>
        <div>
          <h3 class="h-2">${esc(s.title)}</h3>
          <p>${esc(s.body)}</p>
        </div>
        <div class="step__shot">${img(s.image, {
          alt: s.alt,
          sizes: "(max-width: 56rem) 90vw, 30rem",
          lazy: true,
        })}</div>
      </article>`,
  ).join("");

  const sizes = SETS.map(
    (s) => `
      <button type="button" class="size" data-size="${s.size}" aria-pressed="${s.popular ? "true" : "false"}">
        ${s.popular ? "<em>чаще берут</em>" : ""}
        <b class="num">${s.size}</b>
        <span>${esc(s.note)}</span>
      </button>`,
  ).join("");

  const setPerks = SETS.map(
    (s) => `
      <ul class="sets__perks set-perks" data-size="${s.size}"${s.popular ? "" : " hidden"}>
        ${s.perks.map((p) => `<li>${esc(p)}</li>`).join("")}
      </ul>`,
  ).join("");

  const faq = FAQ.map(
    ([q, a]) => `
      <details>
        <summary>${esc(q)}<i aria-hidden="true">+</i></summary>
        <p>${esc(a)}</p>
      </details>`,
  ).join("");

  const hours = BRAND.hours
    .map(([d, t]) => `<tr><th scope="row">${esc(d)}</th><td class="num">${esc(t)}</td></tr>`)
    .join("");

  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(BRAND.description)}">
<meta name="theme-color" content="#f4eee3">
<meta name="format-detection" content="telephone=yes">
<link rel="canonical" href="${BRAND.url}/">
<meta property="og:type" content="website">
<meta property="og:locale" content="ru_RU">
<meta property="og:site_name" content="${esc(BRAND.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(BRAND.description)}">
<meta property="og:url" content="${BRAND.url}/">
<meta property="og:image" content="${BRAND.url}/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="%23221812"/><circle cx="32" cy="32" r="20" fill="%23c9a05c"/><path d="M22 24h8l1 6-7 1z" fill="%233a2318"/><path d="M37 21l7 2-1 6-6-2z" fill="%233a2318"/><path d="M25 37l6-1 2 7-7 1z" fill="%233a2318"/><path d="M38 34l6 1-1 7-6-2z" fill="%233a2318"/></svg>',
  ).replace(/%2523/g, "%23")}">
<script>document.documentElement.className+=" js";</script>
<style>${css}</style>
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
<a class="skip" href="#menu">Перейти к меню</a>

<header class="head">
  <div class="wrap head__in">
    <a class="logo" href="#top">
      <b>кукис</b>
      <span>${esc(BRAND.claim)}</span>
    </a>
    <nav class="nav" aria-label="Основная навигация">${nav}</nav>
    <div class="head__side">
      <a class="head__phone num" href="tel:${BRAND.phoneHref}">${esc(BRAND.phone)}</a>
      <button type="button" class="icon-btn" id="bag" aria-label="Корзина, пусто">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 7h12l-1 13H7L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
        <span id="badge" class="badge num" hidden></span>
      </button>
      <a class="btn" href="#order">Заказать</a>
      <button type="button" class="icon-btn burger" id="burger" aria-label="Открыть меню">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>
      </button>
    </div>
  </div>
</header>

<div class="sheet" id="sheet" aria-hidden="true" role="dialog" aria-label="Меню сайта">
  <div class="wrap head__in">
    <a class="logo" href="#top"><b>кукис</b><span>${esc(BRAND.claim)}</span></a>
    <button type="button" class="icon-btn" id="sheet-close" aria-label="Закрыть меню">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
    </button>
  </div>
  <nav class="wrap" style="flex:1;display:flex" aria-label="Мобильная навигация">
    <ul class="sheet__list">${sheetNav}</ul>
  </nav>
  <div class="wrap" style="padding-bottom:2.5rem">
    <a class="btn btn--lg" href="#order" style="width:100%">Заказать печенье</a>
  </div>
</div>

<main id="top">

  <!-- 1. Оффер -->
  <section class="wrap hero">
    <p class="eyebrow hero__eyebrow"><span class="dot" aria-hidden="true"></span><span id="batch">${esc(HERO.eyebrow)}</span></p>
    <h1 class="h-hero">${HERO.title.map((l, i) => (i === 2 ? `<em>${esc(l)}</em>` : esc(l))).join("<br>")}</h1>
    <p class="lead hero__lead">${esc(HERO.lead)}</p>
    <div class="hero__cta">
      <a class="btn btn--lg" href="#menu">Смотреть меню ${ARROW}</a>
      <a class="btn btn--lg btn--ghost" href="#process">Как мы печём</a>
    </div>
    <div class="hero__shot">${img("hero", {
      alt: "Нью-йоркское печенье с кусками тёмного шоколада на светлой бумаге",
      sizes: "(max-width: 78rem) 92vw, 72rem",
      priority: true,
    })}</div>
    <dl class="hero__facts">${facts}</dl>
  </section>

  <!-- 2. Аппетит -->
  <section class="section section--cream">
    <div class="wrap appetite">
      <div class="appetite__shot reveal">${img("break", {
        alt: "Печенье, разломленное пополам: внутри тянется растопленный шоколад",
        sizes: "(max-width: 60rem) 92vw, 38rem",
        lazy: true,
      })}</div>
      <div class="reveal" style="--d:.08s">
        <p class="eyebrow">${esc(APPETITE.eyebrow)}</p>
        <h2 class="h-1" style="margin-top:1rem">${esc(APPETITE.title)}</h2>
        ${APPETITE.body.map((p) => `<p class="lead" style="margin-top:1.25rem">${esc(p)}</p>`).join("")}
        <p class="quote">${esc(APPETITE.quote)}<span>${esc(APPETITE.quoteBy)}</span></p>
      </div>
    </div>
  </section>

  <!-- 3. Почему мы -->
  <section class="section" id="about">
    <div class="wrap">
      <p class="eyebrow reveal">Почему это стоит своих денег</p>
      <h2 class="h-1 reveal" style="margin-top:1rem;max-width:20ch">Три вещи, на которых мы не экономим</h2>
      <div class="reasons">${reasons}</div>
    </div>
  </section>

  <!-- 4. Каталог -->
  <section class="section section--cream" id="menu">
    <div class="wrap">
      <div class="menu__head">
        <div class="reveal">
          <p class="eyebrow">Меню · девять вкусов</p>
          <h2 class="h-1" style="margin-top:1rem">Выберите своё</h2>
          <p class="lead" style="margin-top:1rem;max-width:44ch">Каждое печенье весит ${BRAND.weight} граммов и печётся в день заказа. Нажмите на строку — покажем состав.</p>
        </div>
        <div class="chips reveal" role="group" aria-label="Фильтр по вкусам">${chips}</div>
      </div>
      <p id="menu-live" class="sr-only" aria-live="polite" style="position:absolute;left:-9999px"></p>
      <ul class="menu__list">${items}</ul>
    </div>
  </section>

  <!-- 5. Преимущества -->
  <section class="section section--dark">
    <div class="wrap">
      <p class="eyebrow reveal">Как это работает</p>
      <h2 class="h-1 reveal" style="margin-top:1rem;max-width:22ch">Условия, о которых не приходится спрашивать</h2>
      <div class="perks">${perks}</div>
    </div>
  </section>

  <!-- 6. Производство -->
  <section class="section" id="process">
    <div class="wrap">
      <p class="eyebrow reveal">Производство</p>
      <h2 class="h-1 reveal" style="margin-top:1rem;max-width:24ch">От муки до коробки — тридцать восемь часов</h2>
      <p class="lead reveal" style="margin-top:1rem;max-width:48ch">Тридцать шесть из них печенье просто лежит в холоде. Именно они и решают всё остальное.</p>
      <div class="steps">${steps}</div>
    </div>
  </section>

  <!-- 7. Индивидуальные заказы -->
  <section class="section section--cream" id="sets">
    <div class="wrap sets">
      <div class="sets__shot reveal">${img("box", {
        alt: "Крафтовая коробка с ассорти печенья",
        sizes: "(max-width: 60rem) 92vw, 32rem",
        lazy: true,
      })}</div>
      <div class="reveal" style="--d:.08s">
        <p class="eyebrow">Наборы и корпоративные заказы</p>
        <h2 class="h-1" style="margin-top:1rem">Соберите коробку</h2>
        <p class="lead" style="margin-top:1rem">Ассорти собираем сами: начинаем с хитов и добавляем вкусы по кругу, чтобы в коробке не повторялось одно и то же. Состав можно поменять — напишите в комментарии к заказу.</p>
        <div class="sizes" role="group" aria-label="Размер набора">${sizes}</div>
        ${setPerks}
        <div class="sets__total">
          <div>
            <p class="sets__price num" id="set-price">—</p>
            <p class="muted" id="set-meta" style="margin-top:.35rem;font-size:.84rem"></p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:.6rem">
            <button type="button" class="btn btn--lg" id="set-add">Собрать коробку</button>
            <a class="btn btn--lg btn--ghost" href="#order">Корпоративный заказ</a>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- 8. Отзывы -->
  <section class="section section--dark" id="reviews">
    <div class="wrap">
      <p class="eyebrow reveal">Отзывы</p>
      <h2 class="h-1 reveal" style="margin-top:1rem">Что пишут после первой коробки</h2>
      <figure class="review reveal">
        <blockquote class="review__text" id="review-text"></blockquote>
        <figcaption class="review__by">
          <b id="review-name"></b>
          <span class="muted" id="review-meta"></span>
        </figcaption>
      </figure>
      <div class="review__nav">
        <button type="button" class="icon-btn" id="review-prev" aria-label="Предыдущий отзыв">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg>
        </button>
        <button type="button" class="icon-btn" id="review-next" aria-label="Следующий отзыв">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M10 6l6 6-6 6"/></svg>
        </button>
        <span class="review__count num" id="review-now"></span>
      </div>
    </div>
  </section>

  <!-- 9. Вопросы -->
  <section class="section" id="faq">
    <div class="wrap">
      <p class="eyebrow reveal">Вопросы</p>
      <h2 class="h-1 reveal" style="margin-top:1rem">Коротко и по делу</h2>
      <div class="faq reveal">${faq}</div>
    </div>
  </section>

  <!-- 10. Финальный CTA -->
  <section class="section section--cream" id="order">
    <div class="wrap order">
      <div class="reveal">
        <p class="eyebrow">Оформление</p>
        <h2 class="h-1" style="margin-top:1rem">Пока оно ещё тёплое</h2>
        <p class="lead" style="margin-top:1rem">Оставьте телефон — перезвоним в течение десяти минут, уточним время и отправим курьера с ближайшей партии. Оплата после подтверждения.</p>
        <div class="summary">
          <div class="summary__row"><span class="muted" id="sum-count">Корзина пуста</span><span class="num" id="sum-goods">0 ₽</span></div>
          <div class="summary__row"><span class="muted">Доставка</span><span class="num" id="sum-delivery">бесплатно</span></div>
          <div class="summary__row summary__row--total"><span>Итого</span><span class="num" id="sum-total">0 ₽</span></div>
        </div>
      </div>

      <div class="reveal" style="--d:.08s">
        <form id="order-form" novalidate>
          <div class="form__row">
            <label class="field">
              <span>Имя</span>
              <input name="name" type="text" autocomplete="name" placeholder="Анна" required>
              <span class="err" role="alert"></span>
            </label>
            <label class="field">
              <span>Телефон</span>
              <input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 900 000-00-00" required>
              <span class="err" role="alert"></span>
            </label>
          </div>
          <label class="field">
            <span>Адрес доставки</span>
            <input name="address" type="text" autocomplete="street-address" placeholder="Улица, дом, квартира" required>
            <span class="err" role="alert"></span>
          </label>
          <label class="field">
            <span>Комментарий — необязательно</span>
            <textarea name="comment" rows="2" placeholder="Ко времени, без орехов, позвонить заранее"></textarea>
          </label>
          <div class="form__foot">
            <button type="submit" class="btn btn--lg">Оформить заказ ${ARROW}</button>
            <p class="form__note">Нажимая кнопку, вы соглашаетесь на обработку персональных данных.</p>
          </div>
        </form>

        <div class="result" id="order-result" hidden>
          <h3>Заказ собран</h3>
          <p>Отправьте его в Telegram одной кнопкой или позвоните — примем и подтвердим за пару минут.</p>
          <pre class="result__msg" id="result-msg"></pre>
          <div class="result__cta">
            <a class="btn" id="result-tg" href="https://t.me/${BRAND.telegram}" target="_blank" rel="noreferrer">Отправить в Telegram</a>
            <a class="btn btn--ghost num" id="result-tel" href="tel:${BRAND.phoneHref}">${esc(BRAND.phone)}</a>
            <button type="button" class="btn btn--ghost" id="result-copy">Скопировать заказ</button>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- 11. Контакты -->
  <section class="section" id="contacts">
    <div class="wrap contacts">
      <div class="reveal">
        <p class="eyebrow">Контакты</p>
        <h2 class="h-1" style="margin-top:1rem">Заходите, мы рядом</h2>
        <ul class="contacts__list">
          <li>${esc(BRAND.address)}<br><span class="muted" style="font-size:.88rem">${esc(BRAND.place)}</span></li>
          <li><a class="num" href="tel:${BRAND.phoneHref}">${esc(BRAND.phone)}</a></li>
          <li><a href="mailto:${BRAND.email}">${esc(BRAND.email)}</a></li>
        </ul>
        <table class="hours">
          <caption>Часы работы</caption>
          <tbody>${hours}</tbody>
        </table>
        <ul class="socials">
          <li><a href="https://t.me/${BRAND.telegram}" target="_blank" rel="noreferrer">Telegram</a></li>
          <li><a href="https://vk.com/${BRAND.telegram}" target="_blank" rel="noreferrer">VK</a></li>
        </ul>
      </div>
      <div class="reveal" style="--d:.08s">
        <div class="sets__shot">${img("step/tray", {
          alt: "Свежая партия печенья на противне",
          sizes: "(max-width: 56rem) 92vw, 34rem",
          lazy: true,
        })}</div>
        <p class="muted" style="margin-top:1rem;font-size:.9rem;max-width:46ch">Цех отделён от зала стеклом. Лучшее время зайти — с 7:30 до 9:00: как раз выходит первая партия, и её обычно дают попробовать.</p>
      </div>
    </div>
  </section>
</main>

<footer class="foot">
  <div class="wrap">
    <div class="foot__top">
      <div>
        <a class="logo" href="#top"><b>кукис</b><span>${esc(BRAND.claim)}</span></a>
        <p class="muted" style="margin-top:1.2rem;max-width:30ch;font-size:.9rem">Пекарня нью-йоркского печенья. Печём каждый день с семи утра на «Флаконе».</p>
      </div>
      <div>
        <h2>Разделы</h2>
        <ul>${NAV.map(([l, h]) => `<li><a href="${h}">${esc(l)}</a></li>`).join("")}</ul>
      </div>
      <div>
        <h2>Связаться</h2>
        <ul>
          <li><a class="num" href="tel:${BRAND.phoneHref}">${esc(BRAND.phone)}</a></li>
          <li><a href="mailto:${BRAND.email}">${esc(BRAND.email)}</a></li>
          <li><a href="https://t.me/${BRAND.telegram}" target="_blank" rel="noreferrer">Telegram</a></li>
        </ul>
      </div>
    </div>
    <div class="foot__bot">
      <p>© ${new Date().getFullYear()} ${esc(BRAND.legal)}</p>
      <p>Информация на сайте не является публичной офертой</p>
    </div>
  </div>
</footer>

<div class="cart" id="cart" aria-label="Корзина">
  <div class="cart__in">
    <div class="cart__list">
      <div>
        <ul class="cart__items" id="cart-items"></ul>
        <div style="padding:0 1.15rem .75rem">
          <button type="button" class="btn btn--ghost" id="cart-clear" style="color:inherit;border-color:rgba(251,247,239,.24);min-height:2.5rem;font-size:.85rem">Очистить</button>
        </div>
      </div>
    </div>
    <div class="cart__bar">
      <button type="button" class="cart__sum" id="cart-toggle" aria-expanded="false" aria-controls="cart-items">
        <b class="num" id="cart-sum">0 ₽</b>
        <span id="cart-count"></span>
      </button>
      <a class="btn btn--light" href="#order">Оформить</a>
    </div>
  </div>
</div>

<script>window.__KUKIS__=${JSON.stringify(boot)};</script>
<style>${lateCss}</style>
<script>${js}</script>
</body>
</html>`;
}
