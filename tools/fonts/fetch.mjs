/**
 * Скачивает начертания с Google Fonts и урезает до символов, которые
 * реально встречаются на русскоязычном сайте.
 *
 *   node tools/fonts/fetch.mjs
 *
 * Google отдаёт полный TTF, если представиться старым браузером: подмножества
 * из современного css2 разрезаны по алфавитам и для инлайна не годятся.
 * Результат — assets/fonts/*.woff2, которые сборщик кладёт в HTML в base64.
 * У страницы не остаётся ни одного внешнего запроса: она работает офлайн
 * и при открытии файла двойным кликом.
 */
import { execFileSync } from "node:child_process";
import { mkdir, writeFile, rm, stat } from "node:fs/promises";
import path from "node:path";

const OUT = "assets/fonts";
const TMP = "/tmp/claude-0/fonts-src";

const UNICODES = [
  "U+0020-007E",
  "U+00A0,U+00AB,U+00BB,U+00D7,U+00B0,U+00A9",
  "U+0401,U+0451,U+0410-044F",
  "U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2026",
  "U+2116,U+20BD,U+2192,U+2022",
].join(",");

const FACES = [
  { family: "Lora", weight: 600, file: "lora-600" },
  { family: "Onest", weight: 400, file: "onest-400" },
  { family: "Onest", weight: 700, file: "onest-700" },
];

await mkdir(OUT, { recursive: true });
await mkdir(TMP, { recursive: true });

for (const face of FACES) {
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${encodeURIComponent(face.family)}:wght@${face.weight}`,
    { headers: { "User-Agent": "Mozilla/4.0" } },
  ).then((r) => r.text());

  const url = css.match(/url\((https:[^)]+\.ttf)\)/)?.[1];
  if (!url) throw new Error(`не нашёл TTF для ${face.family} ${face.weight}`);

  const src = path.join(TMP, `${face.file}.ttf`);
  await writeFile(src, Buffer.from(await fetch(url).then((r) => r.arrayBuffer())));
  const full = (await stat(src)).size;

  const target = path.join(OUT, `${face.file}.woff2`);
  execFileSync("pyftsubset", [
    src,
    `--unicodes=${UNICODES}`,
    "--flavor=woff2",
    "--layout-features=kern,liga,calt,tnum,onum",
    "--no-hinting",
    "--desubroutinize",
    `--output-file=${target}`,
  ]);

  const cut = (await stat(target)).size;
  console.log(
    `  ${face.family} ${face.weight}: ${Math.round(full / 1024)} КБ → ${Math.round(cut / 1024)} КБ`,
  );
}

await rm(TMP, { recursive: true, force: true });
console.log("\nШрифты готовы:", OUT);
