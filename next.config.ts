import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

// KUKIS_STATIC=1 переключает сборку в статический экспорт: получается
// папка с файлами, которую можно положить на любой хостинг без Node.
const isStatic = process.env.KUKIS_STATIC === "1";

const nextConfig: NextConfig = {
  ...(isStatic ? { output: "export" as const, trailingSlash: true } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  images: {
    // При экспорте оптимизировать некому — фотографии жмём заранее.
    unoptimized: isStatic,
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 420, 640, 768, 1024, 1280, 1536, 1920, 2560],
    imageSizes: [96, 128, 192, 256, 384, 512],
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
};

// Заголовки задаёт сервер; в статическом экспорте их берёт на себя .htaccess.
if (!isStatic) {
  nextConfig.headers = async () => [
    { source: "/:path*", headers: securityHeaders },
    {
      source: "/images/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
  ];
}

export default nextConfig;
