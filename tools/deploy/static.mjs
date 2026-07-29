/**
 * Собирает статическую версию сайта и упаковывает в архив.
 *
 *   node tools/deploy/static.mjs
 *
 * На выходе `dist/kukis-static.zip` — распаковать в корень любого хостинга
 * (nginx, Apache, Netlify, Beget, S3). Ни Node, ни сборки на сервере не нужно.
 *
 * Что делает скрипт:
 *  1. временно убирает API-роут — статический экспорт его не поддерживает;
 *  2. собирает Next с output: "export" и неоптимизируемыми картинками;
 *  3. пережимает фотографии под веб (при экспорте их отдаёт сам сервер);
 *  4. кладёт .htaccess и README для того, кто будет заливать;
 *  5. возвращает проект в исходное состояние.
 */
import { execFileSync } from "node:child_process";
import { rename, rm, mkdir, writeFile, readdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const API = "src/app/api";
const API_OFF = "src/app/_api_disabled_for_export";
const OUT = "out";
const DIST = "dist";
const ARCHIVE = "kukis-static.zip";

const run = (cmd, args, { env = {}, cwd } = {}) =>
  execFileSync(cmd, args, { stdio: "inherit", cwd, env: { ...process.env, ...env } });

async function walk(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await walk(full)));
    else found.push(full);
  }
  return found;
}

let moved = false;
try {
  if (existsSync(API)) {
    await rename(API, API_OFF);
    moved = true;
    console.log("· API-роут временно отключён (статика его не умеет)");
  }

  await rm(OUT, { recursive: true, force: true });
  await rm(".next", { recursive: true, force: true });

  console.log("· сборка");
  run("npx", ["next", "build"], { env: { KUKIS_STATIC: "1" } });

  // При экспорте next/image не оптимизирует на лету: на все вьюпорты
  // уходит один файл. Поэтому подбираем ширину под то, как кадр реально
  // показывается на странице, и пережимаем. Имена файлов не трогаем —
  // ссылки в разметке и в RSC-пейлоаде должны совпадать до символа.
  console.log("· пережимаем фотографии");
  const WIDTHS = [
    [/images\/hero\./, 900],
    [/images\/gift\./, 800],
    [/images\/og\./, 1200],
    [/images\/catalog\//, 760],
    [/images\/process\//, 900],
    [/images\/about\./, 1000],
  ];
  let before = 0;
  let after = 0;
  for (const file of await walk(path.join(OUT, "images"))) {
    if (!/\.jpe?g$/i.test(file)) continue;
    before += (await stat(file)).size;
    const rule = WIDTHS.find(([re]) => re.test(file.replace(/\\/g, "/")));
    const buf = await sharp(file)
      .resize({ width: rule ? rule[1] : 900, withoutEnlargement: true })
      .jpeg({ quality: 70, progressive: true, mozjpeg: true, chromaSubsampling: "4:2:0" })
      .toBuffer();
    await writeFile(file, buf);
    after += buf.length;
  }
  console.log(`  ${Math.round(before / 1024)} КБ → ${Math.round(after / 1024)} КБ`);

  await writeFile(
    path.join(OUT, ".htaccess"),
    `# Кеш статики на год, HTML — без кеша
<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType image/webp "access plus 1 year"
  ExpiresByType image/jpeg "access plus 1 year"
  ExpiresByType image/svg+xml "access plus 1 year"
  ExpiresByType text/css "access plus 1 year"
  ExpiresByType application/javascript "access plus 1 year"
  ExpiresByType font/woff2 "access plus 1 year"
  ExpiresByType text/html "access plus 0 seconds"
</IfModule>

<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript image/svg+xml
</IfModule>

<IfModule mod_headers.c>
  Header set X-Content-Type-Options "nosniff"
  Header set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>

ErrorDocument 404 /404.html
`,
  );

  await writeFile(
    path.join(OUT, "КАК-ЗАЛИТЬ.txt"),
    `САЙТ «КУКИС» — статическая сборка
=================================

Что это
  Готовые файлы сайта. Ни Node.js, ни сборки на сервере не нужно.

Как залить
  Скопируйте всё содержимое этой папки в корень сайта
  (public_html / www / htdocs — зависит от хостинга).
  Точку входа index.html трогать не надо.

  Netlify, Vercel, Cloudflare Pages: просто перетащите папку в интерфейс.
  Обычный хостинг: залейте по FTP, .htaccess уже внутри.

Перед запуском поменяйте
  1. Телефон, адрес и соцсети — сейчас в файлах стоят демонстрационные.
  2. Домен: в исходниках это BRAND.url в src/lib/content.ts.
     От него считаются canonical, Open Graph, sitemap.xml и robots.txt,
     поэтому после смены домена сборку нужно повторить.

Форма заказа
  В статической сборке нет серверной части, поэтому форма при отправке
  предложит позвонить или отправить готовое сообщение в Telegram —
  заявка не теряется.

  Чтобы форма отправлялась сама, нужен бэкенд: разверните проект
  на Node-хостинге (Vercel и подобные) — там заработает /api/order,
  либо подставьте в форму адрес своего обработчика.

Фотографии
  Сейчас это временные изображения, сгенерированные кодом.
  Замените их своей съёмкой: положите файлы с теми же именами
  в public/images в исходниках и пересоберите.
`,
  );

  await mkdir(DIST, { recursive: true });
  await rm(path.join(DIST, ARCHIVE), { force: true });
  console.log("· упаковка");
  run("zip", ["-rq", path.join("..", DIST, ARCHIVE), "."], { cwd: OUT });
} finally {
  if (moved && existsSync(API_OFF)) {
    await rename(API_OFF, API);
    console.log("· API-роут возвращён на место");
  }
}

console.log(`\nГотово: ${DIST}/${ARCHIVE}`);
