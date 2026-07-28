import { BRAND, COOKIES, FAQ, REVIEWS } from "@/lib/content";

/**
 * Schema.org: пекарня, каталог товаров и вопросы-ответы.
 * Данные берутся из того же источника, что и вёрстка, — расхождений не будет.
 */
export function JsonLd() {
  const bakery = {
    "@type": "Bakery",
    "@id": `${BRAND.url}/#bakery`,
    name: BRAND.name,
    legalName: BRAND.legalName,
    description: BRAND.description,
    url: BRAND.url,
    telephone: BRAND.phone,
    email: BRAND.email,
    image: `${BRAND.url}/images/og.jpg`,
    priceRange: "₽₽",
    servesCuisine: "Десерты",
    address: {
      "@type": "PostalAddress",
      streetAddress: BRAND.address.street,
      addressLocality: BRAND.address.city,
      postalCode: BRAND.address.postal,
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
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Sunday"],
        opens: "10:00",
        closes: "21:00",
      },
    ],
    sameAs: BRAND.socials.map((social) => social.href),
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "5",
      reviewCount: String(REVIEWS.length),
      bestRating: "5",
    },
  };

  const catalog = {
    "@type": "ItemList",
    "@id": `${BRAND.url}/#catalog`,
    name: "Каталог печенья КУКИС",
    numberOfItems: COOKIES.length,
    itemListElement: COOKIES.map((cookie, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Product",
        name: `Печенье «${cookie.name}»`,
        description: cookie.description,
        image: `${BRAND.url}${cookie.image}`,
        weight: { "@type": "QuantitativeValue", value: BRAND.weightGrams, unitCode: "GRM" },
        brand: { "@type": "Brand", name: BRAND.name },
        offers: {
          "@type": "Offer",
          price: cookie.price,
          priceCurrency: "RUB",
          availability: "https://schema.org/InStock",
          url: `${BRAND.url}/#catalog`,
        },
      },
    })),
  };

  const faq = {
    "@type": "FAQPage",
    "@id": `${BRAND.url}/#faq`,
    mainEntity: FAQ.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };

  const website = {
    "@type": "WebSite",
    "@id": `${BRAND.url}/#website`,
    url: BRAND.url,
    name: BRAND.name,
    inLanguage: "ru-RU",
    publisher: { "@id": `${BRAND.url}/#bakery` },
  };

  const graph = { "@context": "https://schema.org", "@graph": [bakery, website, catalog, faq] };

  return (
    <script
      type="application/ld+json"
      // Данные статические и берутся из собственного модуля, внешнего ввода нет.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}
