import type { MetadataRoute } from "next";

import { BRAND } from "@/lib/content";

// Нужно для статического экспорта: файл генерируется на сборке, не в рантайме.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/"] }],
    sitemap: `${BRAND.url}/sitemap.xml`,
    host: BRAND.url,
  };
}
