import { CreditCard, Gift, ShieldCheck, Truck } from "lucide-react";

import { ADVANTAGES, NUMBERS } from "@/lib/content";

const ICONS = {
  truck: Truck,
  gift: Gift,
  card: CreditCard,
  shield: ShieldCheck,
} as const;

/**
 * Преимущества. Сначала сухие цифры о продукте, следом —
 * бытовые обещания о сервисе. Разный вес, разная подача.
 */
export function Numbers() {
  return (
    <section id="numbers" className="dark-warm py-24 text-cream lg:py-32">
      <div className="shell">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="display-md max-w-[22ch]" data-reveal="up">
            Всё, что можно измерить, —&nbsp;измерено
          </h2>
          <p className="max-w-[30ch] text-cream/55" data-reveal="up" data-reveal-delay="0.06">
            Мы не любим слово «натуральный». Вместо него — цифры, которые можно
            проверить.
          </p>
        </div>

        <dl className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:mt-20 lg:grid-cols-6 lg:gap-x-4">
          {NUMBERS.map((item, index) => (
            <div
              key={item.label}
              className="border-t border-cream/15 pt-5"
              data-reveal="up"
              data-reveal-delay={String(index * 0.05)}
            >
              <dt className="flex items-baseline gap-1">
                <span className="font-display text-[clamp(2.4rem,4.4vw,3.4rem)] leading-none tabular-nums">
                  {item.value}
                </span>
                <span className="text-[0.8125rem] text-gold">{item.unit}</span>
              </dt>
              <dd className="mt-3 max-w-[16ch] text-[0.8125rem] leading-snug text-cream/50">
                {item.label}
              </dd>
            </div>
          ))}
        </dl>

        <ul className="mt-20 grid gap-px overflow-hidden rounded-[1.25rem] bg-cream/12 sm:grid-cols-2 lg:grid-cols-4">
          {ADVANTAGES.map((item, index) => {
            const Icon = ICONS[item.icon as keyof typeof ICONS];
            return (
              <li
                key={item.title}
                className="group bg-ink p-7 transition-colors duration-500 hover:bg-espresso lg:p-8"
                data-reveal="up"
                data-reveal-delay={String(index * 0.05)}
              >
                <Icon
                  className="size-5 text-gold transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5"
                  aria-hidden
                />
                <h3 className="mt-5 font-sans text-[1.0625rem] font-medium tracking-[-0.01em]">
                  {item.title}
                </h3>
                <p className="mt-2.5 text-[0.875rem] leading-[1.6] text-cream/55">
                  {item.body}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
