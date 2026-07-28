import placeholders from "../../public/images/placeholders.json";

const map = placeholders as Record<string, string>;

/**
 * Крошечный base64-превью для next/image: кадр появляется размытым,
 * а не белым прямоугольником. Генерируется вместе с фотографиями.
 */
export function blurFor(src: string): string | undefined {
  return map[src.replace(/^\/images\//, "")];
}
