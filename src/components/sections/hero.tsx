import type { CSSProperties } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";

import { BRAND } from "@/lib/content";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { Steam } from "@/components/ui/steam";
import { NextBatch } from "@/components/sections/next-batch";

const FACTS = [
  { value: "36 ч", label: "выдержка теста" },
  { value: "120 г", label: "вес печенья" },
  { value: "90 мин", label: "доставка по ТТК" },
];

export function Hero() {
  return (
    <section
      id="top"
      className="dark-warm relative isolate min-h-[100svh] overflow-hidden text-cream"
    >
      {/* Кадр: на мобильном — фон под текстом, на десктопе — правая колонна. */}
      <div className="absolute inset-0 lg:inset-y-0 lg:right-0 lg:left-auto lg:w-[47%]">
        <div className="absolute inset-0 scale-[1.06]" data-parallax="0.06">
          <Photo
            src="/images/hero.jpg"
            alt="Стопка тёплого нью-йоркского печенья с кусками тёмного шоколада рядом с высоким стаканом холодного молока"
            fill
            priority
            fetchPriority="high"
            quality={58}
            sizes="(max-width: 1023px) 100vw, 47vw"
            className="object-cover object-[44%_58%] lg:object-[58%_46%]"
          />
        </div>
        <Steam className="absolute inset-x-[18%] top-[6%] bottom-[46%] hidden lg:block" />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-ink from-18% via-ink/78 via-52% to-ink/8 lg:bg-gradient-to-r lg:from-ink lg:from-0% lg:via-ink/45 lg:via-50% lg:to-ink/5"
        />
      </div>

      <div className="shell relative flex min-h-[100svh] flex-col justify-end pt-32 pb-10 sm:pb-12 lg:justify-center lg:pt-28 lg:pb-24">
        <div className="max-w-[46rem] lg:max-w-[34rem] xl:max-w-[42rem]">
          <p className="eyebrow enter flex flex-wrap items-center gap-x-3 gap-y-1 text-gold">
            <span>Москва · «Флакон»</span>
            <span aria-hidden className="h-px w-6 bg-gold/50" />
            <NextBatch />
          </p>

          <h1 className="display-xl mt-6 lg:mt-8">
            <span className="block overflow-hidden">
              <span className="enter-line block" style={{ "--enter-delay": "0.02s" } as CSSProperties}>
                Ещё тёплое.
              </span>
            </span>
            <span className="block overflow-hidden text-gold">
              <span className="enter-line block" style={{ "--enter-delay": "0.09s" } as CSSProperties}>
                Уже ваше.
              </span>
            </span>
          </h1>

          <p
            className="lede enter-soft mt-7 max-w-[34rem] text-cream/72"
            style={{ "--enter-delay": "0.10s" } as CSSProperties}
          >
            Нью-йоркское печенье по 120 граммов. Тесто выдерживаем 36 часов, печём
            партиями с семи утра и привозим за полтора часа — пока шоколад внутри
            ещё течёт.
          </p>

          <div
            className="enter-soft mt-9 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4"
            style={{ "--enter-delay": "0.20s" } as CSSProperties}
          >
            <Button asChild size="lg" variant="cream">
              <a href="#catalog">
                Выбрать вкус
                <ArrowUpRight aria-hidden />
              </a>
            </Button>
            <Button asChild size="lg" variant="outline" className="text-cream">
              <a href="#process">Как мы печём</a>
            </Button>
          </div>

          <dl
            className="enter mt-12 grid max-w-[30rem] grid-cols-3 gap-4 border-t border-cream/15 pt-6 lg:mt-16"
            style={{ "--enter-delay": "0.28s" } as CSSProperties}
          >
            {FACTS.map((fact) => (
              <div key={fact.label}>
                <dt className="display-sm text-cream tabular-nums">{fact.value}</dt>
                <dd className="mt-1 text-[0.75rem] leading-snug text-cream/60">
                  {fact.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <a
          href="#taste"
          className="group absolute right-[clamp(1.125rem,4.2vw,5rem)] bottom-9 hidden items-center gap-3 text-[0.6875rem] tracking-[0.22em] text-cream/65 uppercase transition-colors duration-300 hover:text-cream lg:flex"
        >
          Листайте
          <span className="grid size-9 place-items-center rounded-full border border-cream/25 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-1 group-hover:border-cream/60">
            <ArrowDown className="size-3.5" aria-hidden />
          </span>
        </a>
      </div>

      <span
        id="hero-sentinel"
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      />
      <span className="sr-only">{BRAND.description}</span>
    </section>
  );
}
