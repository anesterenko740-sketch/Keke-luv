const ITEMS = [
  "36 часов выдержки",
  "120 граммов",
  "бельгийский шоколад 54,5 %",
  "масло 82,5 %",
  "печём с 7:00",
  "доставка за 90 минут",
  "ноль консервантов",
  "девять вкусов",
];

/**
 * Бегущая строка на стыке тёмного и светлого — перебивка ритма
 * и одновременно место для фактов, которые снимают возражения.
 */
export function Ticker() {
  const line = [...ITEMS, ...ITEMS];

  return (
    <div className="marquee overflow-hidden border-y border-cream/10 bg-espresso py-4 text-cream lg:py-5">
      <div
        className="marquee-track flex w-max items-center gap-8 lg:gap-12"
        style={{ "--marquee-duration": "48s" } as React.CSSProperties}
      >
        {line.map((item, index) => (
          <span key={index} className="flex shrink-0 items-center gap-8 lg:gap-12">
            <span className="text-[0.8125rem] tracking-[0.02em] whitespace-nowrap text-cream/72">
              {item}
            </span>
            <span aria-hidden className="size-1 shrink-0 rounded-full bg-gold/60" />
          </span>
        ))}
      </div>
    </div>
  );
}
