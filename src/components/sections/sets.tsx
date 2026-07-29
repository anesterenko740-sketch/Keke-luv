"use client";

import * as React from "react";
import { ArrowUpRight, Check } from "lucide-react";

import { BRAND, COOKIES, SETS } from "@/lib/content";
import { cn, formatPrice, plural } from "@/lib/utils";
import { useCart } from "@/components/providers/cart";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";

/** Ассорти собираем по кругу, начиная с хитов — так набор всегда разный. */
const ORDER = [
  "classic",
  "double",
  "caramel",
  "raspberry",
  "pistachio",
  "oreo",
  "velvet",
  "white",
  "matcha",
];

function assortment(size: number) {
  const lines = new Map<string, number>();
  for (let i = 0; i < size; i += 1) {
    const slug = ORDER[i % ORDER.length] as string;
    lines.set(slug, (lines.get(slug) ?? 0) + 1);
  }
  return lines;
}

function priceOf(size: number) {
  let total = 0;
  assortment(size).forEach((qty, slug) => {
    const cookie = COOKIES.find((item) => item.slug === slug);
    if (cookie) total += cookie.price * qty;
  });
  return total;
}

export function Sets() {
  const [size, setSize] = React.useState<number>(12);
  const { add, open } = useCart();
  const [added, setAdded] = React.useState(false);

  const active = SETS.find((set) => set.id === size) ?? SETS[1];
  const total = priceOf(size);

  const handleAdd = () => {
    assortment(size).forEach((qty, slug) => add(slug, qty));
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
    open();
  };

  return (
    <section id="sets" className="bg-milk py-24 lg:py-36">
      <div className="shell">
        <div className="grid items-center gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <div
              className="relative aspect-[4/5] overflow-hidden rounded-[1.75rem] shadow-[var(--shadow-lift)]"
              data-reveal="mask"
            >
              <Photo
                src="/images/gift.jpg"
                alt="Крафтовая коробка с лентой и печеньем — подарочный набор «КУКИС»"
                fill
                sizes="(max-width: 1023px) 92vw, 40vw"
                className="object-cover"
                data-zoom="1.07"
              />
            </div>
          </div>

          <div className="lg:col-span-6 lg:col-start-7">
            <p className="eyebrow text-caramel" data-reveal="fade">
              Наборы и индивидуальные заказы
            </p>
            <h2 className="display-lg mt-5" data-reveal="up" data-reveal-delay="0.05">
              Соберите коробку
            </h2>
            <p
              className="lede mt-5 max-w-[38rem] text-espresso/65"
              data-reveal="up"
              data-reveal-delay="0.1"
            >
              Ассорти собираем сами: начинаем с хитов и добавляем вкусы по кругу,
              чтобы в коробке не повторялось одно и то же. Состав можно поменять —
              напишите в комментарии к заказу.
            </p>

            <div
              className="mt-9 flex flex-wrap gap-2.5"
              role="group"
              aria-label="Размер набора"
              data-reveal="up"
              data-reveal-delay="0.14"
            >
              {SETS.map((set) => {
                const isActive = set.id === size;
                return (
                  <button
                    key={set.id}
                    type="button"
                    onClick={() => setSize(set.id)}
                    aria-pressed={isActive}
                    className={cn(
                      "relative rounded-2xl border px-5 py-4 text-left transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      isActive
                        ? "border-espresso bg-espresso text-milk"
                        : "border-espresso/15 hover:border-espresso/45 hover:bg-cream/60",
                    )}
                  >
                    <span className="block font-display text-[1.5rem] leading-none tabular-nums">
                      {set.id}
                    </span>
                    <span
                      className={cn(
                        "mt-2 block text-[0.75rem]",
                        isActive ? "text-milk/70" : "text-espresso/62",
                      )}
                    >
                      {set.subtitle}
                    </span>
                    {"popular" in set && set.popular ? (
                      <span className="absolute -top-2.5 right-3 rounded-full bg-caramel px-2 py-0.5 text-[0.625rem] font-semibold tracking-[0.1em] text-milk uppercase">
                        Чаще берут
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <ul
              className="mt-8 space-y-2.5"
              data-reveal="up"
              data-reveal-delay="0.18"
              aria-live="polite"
            >
              {active?.perks.map((perk) => (
                <li key={perk} className="flex items-start gap-3 text-espresso/70">
                  <Check className="mt-1 size-4 shrink-0 text-caramel" aria-hidden />
                  {perk}
                </li>
              ))}
            </ul>

            <div
              className="mt-9 flex flex-col gap-6 border-t border-espresso/12 pt-7 xl:flex-row xl:items-center xl:justify-between"
              data-reveal="up"
              data-reveal-delay="0.22"
            >
              <div>
                <p className="display-md tabular-nums">{formatPrice(total)}</p>
                <p className="mt-1 text-[0.8125rem] text-espresso/62">
                  {size} {plural(size, ["печенье", "печенья", "печений"])} ·{" "}
                  {(size * BRAND.weightGrams) / 1000} кг ·{" "}
                  {total >= BRAND.freeDeliveryFrom ? "доставка бесплатно" : "доставка 390 ₽"}
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button size="lg" onClick={handleAdd}>
                  {added ? "Добавили" : "В корзину"}
                  {added ? <Check aria-hidden /> : null}
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#order">
                    Корпоративный заказ
                    <ArrowUpRight aria-hidden />
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
