"use client";

import * as React from "react";
import { Check, Plus } from "lucide-react";

import { BRAND, COOKIES, FILTERS, type Cookie } from "@/lib/content";
import { cn, formatPrice, plural } from "@/lib/utils";
import { useCart } from "@/components/providers/cart";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";

export function Catalog() {
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["id"]>("all");
  const visible = React.useMemo(
    () => (filter === "all" ? COOKIES : COOKIES.filter((c) => c.tags.includes(filter))),
    [filter],
  );

  return (
    <section id="catalog" className="paper bg-milk py-24 lg:py-36">
      <div className="shell">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[34rem]">
            <p className="eyebrow text-caramel" data-reveal="fade">
              Каталог · девять вкусов
            </p>
            <h2 className="display-lg mt-5" data-reveal="up" data-reveal-delay="0.06">
              Выберите свой
            </h2>
            <p
              className="lede mt-5 text-espresso/65"
              data-reveal="up"
              data-reveal-delay="0.1"
            >
              Каждое печенье весит {BRAND.weightGrams} граммов и печётся в день заказа.
              Начните с классического — если не знаете, чего хотите.
            </p>
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Фильтр по вкусам"
            data-reveal="up"
            data-reveal-delay="0.14"
          >
            {FILTERS.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={active}
                  className={cn(
                    "rounded-full border px-4 py-2 text-[0.8125rem] transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    active
                      ? "border-espresso bg-espresso text-milk"
                      : "border-espresso/18 text-espresso/70 hover:border-espresso/45 hover:text-espresso",
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <p aria-live="polite" className="sr-only">
          Показано {visible.length} {plural(visible.length, ["вкус", "вкуса", "вкусов"])}
        </p>

        <ul className="mt-12 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:mt-16 xl:grid-cols-3">
          {visible.map((cookie, index) => (
            <CookieCard key={cookie.slug} cookie={cookie} index={index} />
          ))}
        </ul>

        <div className="mt-16 flex flex-col items-center gap-4 text-center" data-reveal="up">
          <p className="text-espresso/65">
            Не можете выбрать — соберите коробку из шести или двенадцати штук.
          </p>
          <Button asChild size="lg" variant="outline">
            <a href="#sets">Собрать набор</a>
          </Button>
        </div>
      </div>
    </section>
  );
}

function CookieCard({ cookie, index }: { cookie: Cookie; index: number }) {
  const { add, lastAdded } = useCart();
  const justAdded = lastAdded === cookie.slug;

  return (
    <li
      className="group relative flex flex-col"
      data-reveal="up"
      data-reveal-delay={String(Math.min(index, 5) * 0.05)}
    >
      <div className="relative aspect-[5/6] overflow-hidden rounded-[1.25rem] bg-cocoa">
        <Photo
          src={cookie.image}
          alt={cookie.alt}
          fill
          quality={68}
          sizes="(max-width: 639px) 92vw, (max-width: 1279px) 46vw, 30vw"
          className="object-cover transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.055]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent opacity-70 transition-opacity duration-700 group-hover:opacity-40"
        />

        {cookie.featured ? (
          <span className="absolute top-4 left-4 rounded-full bg-milk/92 px-3 py-1 text-[0.6875rem] font-semibold tracking-[0.14em] text-espresso uppercase backdrop-blur-sm">
            Хит
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => add(cookie.slug)}
          className={cn(
            "absolute right-4 bottom-4 grid size-12 place-items-center rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            "bg-milk/92 text-espresso backdrop-blur-sm hover:bg-caramel hover:text-milk",
            "focus-visible:bg-caramel focus-visible:text-milk",
            justAdded && "scale-110 bg-caramel text-milk",
          )}
          aria-label={`Добавить «${cookie.name}» в корзину`}
        >
          {justAdded ? (
            <Check className="size-5" aria-hidden />
          ) : (
            <Plus className="size-5 transition-transform duration-500 group-hover:rotate-90" aria-hidden />
          )}
        </button>
      </div>

      <div className="mt-5 flex flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="display-sm">{cookie.name}</h3>
          <span className="shrink-0 text-[0.9375rem] font-medium tabular-nums">
            {formatPrice(cookie.price)}
          </span>
        </div>
        <p className="mt-1 text-[0.8125rem] tracking-[0.02em] text-caramel">
          {cookie.subtitle}
        </p>
        <p className="mt-3.5 flex-1 text-[0.9375rem] leading-[1.6] text-espresso/62">
          {cookie.description}
        </p>
        <ul className="mt-5 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-espresso/10 pt-4 text-[0.75rem] text-espresso/45">
          {cookie.inside.map((item) => (
            <li key={item} className="after:ml-3 after:content-['·'] last:after:content-['']">
              {item}
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}
