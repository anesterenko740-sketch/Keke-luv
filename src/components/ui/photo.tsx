import Image, { type ImageProps } from "next/image";

import { blurFor } from "@/lib/images";
import { cn } from "@/lib/utils";

type PhotoProps = Omit<ImageProps, "placeholder" | "blurDataURL"> & {
  /** Обёртка кадра: скругление, тень, обрезка. */
  frameClassName?: string;
};

/**
 * Обёртка next/image: подставляет base64-превью и держит единый
 * визуальный характер кадров по всему сайту.
 */
export function Photo({ className, frameClassName, src, alt, ...props }: PhotoProps) {
  const blur = typeof src === "string" ? blurFor(src) : undefined;
  const image = (
    <Image
      src={src}
      alt={alt}
      className={cn("object-cover", className)}
      placeholder={blur ? "blur" : "empty"}
      blurDataURL={blur}
      {...props}
    />
  );
  if (!frameClassName) return image;
  return <div className={cn("relative overflow-hidden", frameClassName)}>{image}</div>;
}
