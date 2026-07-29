import type { MetadataRoute } from "next";

import { BRAND } from "@/lib/content";

// Нужно для статического экспорта: файл генерируется на сборке, не в рантайме.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: BRAND.url, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${BRAND.url}/#catalog`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BRAND.url}/#process`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BRAND.url}/#sets`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BRAND.url}/#faq`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BRAND.url}/#contacts`, lastModified: now, changeFrequency: "yearly", priority: 0.5 },
  ];
}
