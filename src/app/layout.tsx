import type { Metadata, Viewport } from "next";
import dynamic from "next/dynamic";
import { Golos_Text, Prata } from "next/font/google";

import "./globals.css";

import { BRAND } from "@/lib/content";
import { CartProvider } from "@/components/providers/cart";
import { Motion } from "@/components/providers/motion";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { JsonLd } from "@/components/seo/json-ld";

// Ящик корзины и аккордеон нужны по клику, а не при первой отрисовке:
// Radix уезжает из стартового бандла и не мешает первому кадру.
const CartDrawer = dynamic(() =>
  import("@/components/cart/cart-drawer").then((m) => m.CartDrawer),
);

const prata = Prata({
  weight: "400",
  subsets: ["cyrillic", "latin"],
  display: "swap",
  variable: "--font-prata",
});

const golos = Golos_Text({
  subsets: ["cyrillic", "latin"],
  display: "swap",
  variable: "--font-golos",
});

const title = "КУКИС — нью-йоркское печенье с доставкой по Москве за 90 минут";
const description =
  "Печём нью-йоркское печенье по 120 граммов: тесто выдерживаем 36 часов, шоколад ломаем кусками, партии выходят каждые два часа с 7:00. Доставка по Москве за 90 минут, от 2 500 ₽ — бесплатно.";

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.url),
  title: {
    default: title,
    template: "%s · КУКИС",
  },
  description,
  applicationName: BRAND.name,
  keywords: [
    "нью-йоркское печенье",
    "печенье с доставкой Москва",
    "cookies Москва",
    "печенье с шоколадом",
    "подарочный набор печенья",
    "корпоративные подарки печенье",
  ],
  authors: [{ name: BRAND.legalName }],
  creator: BRAND.legalName,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    url: BRAND.url,
    siteName: BRAND.name,
    title,
    description,
    images: [
      {
        url: "/images/og.jpg",
        width: 1200,
        height: 630,
        alt: "Тёплое нью-йоркское печенье «КУКИС» с кусками тёмного шоколада",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/images/og.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  manifest: "/manifest.webmanifest",
  category: "food",
  formatDetection: { telephone: true, address: false, email: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf7f0" },
    { media: "(prefers-color-scheme: dark)", color: "#150b06" },
  ],
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${prata.variable} ${golos.variable}`}>
      <head>
        {/* Ставим флаг до первой отрисовки: скрытые блоки не мигают,
            а без JS или при reduce-motion страница остаётся читаемой. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{matchMedia('(prefers-reduced-motion: no-preference)').matches&&document.documentElement.classList.add('motion')}catch(e){}",
          }}
        />
      </head>
      <body className="grain antialiased">
        <a
          href="#catalog"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-full focus:bg-espresso focus:px-5 focus:py-3 focus:text-milk"
        >
          Перейти к каталогу
        </a>

        <CartProvider>
          <Motion />
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
          <CartDrawer />
        </CartProvider>

        <JsonLd />
      </body>
    </html>
  );
}
