/**
 * Подстановка настоящих фотографий вместо сгенерированных.
 *
 *   node tools/photos/import.mjs <папка-с-исходниками>
 *
 * Скрипт разбирает исходники по слотам сайта, кадрирует под нужные
 * пропорции, пережимает и пересобирает base64-превью. Код сайта при этом
 * не меняется — имена файлов зафиксированы.
 *
 * Как он ищет файл под слот: по имени. Достаточно, чтобы в имени исходника
 * встречался ключ слота, например `hero-2.jpg`, `catalog-classic.jpeg`,
 * `process_oven.png`. Регистр и разделители значения не имеют.
 */
import sharp from "sharp";
import { readdir, mkdir, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const SRC = process.argv[2];
const OUT = "public/images";

/** Слоты: путь → целевой размер и пропорции, под которые режем. */
const SLOTS = [
  { key: "hero", file: "hero.jpg", width: 1400, height: 1750 },
  { key: "about", file: "about.jpg", width: 1400, height: 1050 },
  { key: "gift", file: "gift.jpg", width: 1100, height: 1350 },
  { key: "og", file: "og.jpg", width: 1200, height: 630 },
  ...[
    "classic",
    "double",
    "caramel",
    "pistachio",
    "oreo",
    "velvet",
    "white",
    "raspberry",
    "matcha",
  ].map((slug) => ({
    key: `catalog-${slug}`,
    alt: slug,
    file: `catalog/${slug}.jpg`,
    width: 1000,
    height: 1150,
  })),
  ...["butter", "dough", "chocolate", "rest", "oven", "rack", "packing"].map((slug) => ({
    key: `process-${slug}`,
    alt: slug,
    file: `process/${slug}.jpg`,
    width: 1400,
    height: 1000,
  })),
];

/** Разбираем имя файла на слова: подстрока ловила «og» внутри «catalog». */
const tokens = (name) =>
  path
    .basename(name, path.extname(name))
    .toLowerCase()
    .split(/[^a-zа-я0-9]+/i)
    .filter(Boolean);

/** Слот подходит, если в имени есть все его слова. */
const matches = (name, slot) => {
  const words = tokens(name);
  const needed = slot.key.split("-");
  if (needed.every((w) => words.includes(w))) return true;
  return Boolean(slot.alt) && words.includes(slot.alt);
};

if (!SRC || !existsSync(SRC)) {
  console.error("Укажите папку с исходниками: node tools/photos/import.mjs ./photos");
  process.exit(1);
}

const files = (await readdir(SRC)).filter((f) => /\.(jpe?g|png|webp|avif|tiff?)$/i.test(f));
if (files.length === 0) {
  console.error(`В ${SRC} нет изображений.`);
  process.exit(1);
}

const placeholders = JSON.parse(
  existsSync(`${OUT}/placeholders.json`) ? await readFile(`${OUT}/placeholders.json`, "utf8") : "{}",
);

let done = 0;
const missing = [];

for (const slot of SLOTS) {
  const match = files.find((f) => matches(f, slot));

  if (!match) {
    missing.push(slot.key);
    continue;
  }

  const target = path.join(OUT, slot.file);
  await mkdir(path.dirname(target), { recursive: true });

  const pipeline = sharp(path.join(SRC, match))
    .rotate() // учитываем EXIF-ориентацию
    .resize(slot.width, slot.height, { fit: "cover", position: "attention" });

  await pipeline
    .clone()
    .jpeg({ quality: 84, progressive: true, chromaSubsampling: "4:4:4", mozjpeg: true })
    .toFile(target);

  const blur = await sharp(path.join(SRC, match))
    .rotate()
    .resize(12, Math.max(1, Math.round((12 * slot.height) / slot.width)), { fit: "cover" })
    .jpeg({ quality: 40 })
    .toBuffer();

  placeholders[slot.file] = `data:image/jpeg;base64,${blur.toString("base64")}`;
  console.log(`  ${slot.file.padEnd(26)} ← ${match}`);
  done += 1;
}

await writeFile(`${OUT}/placeholders.json`, JSON.stringify(placeholders, null, 2) + "\n");

console.log(`\nПодставлено: ${done} из ${SLOTS.length}`);
if (missing.length) {
  console.log(`Не нашлось исходников для: ${missing.join(", ")}`);
  console.log("Для этих слотов остались прежние файлы.");
}
console.log("\nДальше: npx next build");
