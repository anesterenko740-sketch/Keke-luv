import { Star } from "lucide-react";

import { REVIEWS } from "@/lib/content";

const HALF = Math.ceil(REVIEWS.length / 2);
const ROWS = [REVIEWS.slice(0, HALF), REVIEWS.slice(HALF)];

/**
 * Отзывы едут двумя лентами навстречу друг другу с разной скоростью —
 * читается как живой поток, а не как карусель со стрелками.
 */
export function Reviews() {
  return (
    <section id="reviews" className="overflow-hidden bg-espresso py-24 text-cream lg:py-32">
      <div className="shell">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[34rem]">
            <p className="eyebrow text-gold" data-reveal="fade">
              Отзывы
            </p>
            <h2 className="display-lg mt-5" data-reveal="up" data-reveal-delay="0.05">
              Что пишут после
              <br />
              первой коробки
            </h2>
          </div>
          <p className="max-w-[26ch] text-cream/65" data-reveal="up" data-reveal-delay="0.1">
            Собираем всё, включая неудобное: жалобы на долгую доставку и просьбы
            вернуть матчу в постоянное меню.
          </p>
        </div>
      </div>

      <div className="mt-14 space-y-5 lg:mt-20">
        {ROWS.map((row, rowIndex) => (
          <div key={rowIndex} className="marquee overflow-hidden">
            <ul
              className="marquee-track flex w-max gap-5"
              data-direction={rowIndex === 1 ? "reverse" : undefined}
              style={
                {
                  "--marquee-duration": rowIndex === 1 ? "66s" : "54s",
                } as React.CSSProperties
              }
            >
              {[...row, ...row].map((review, index) => (
                <li
                  key={`${review.name}-${index}`}
                  className="w-[80vw] shrink-0 rounded-[1.25rem] border border-cream/12 bg-ink/40 p-7 sm:w-[26rem] lg:w-[28rem]"
                >
                  <div
                    className="flex gap-0.5 text-gold"
                    role="img"
                    aria-label={`Оценка ${review.rating} из 5`}
                  >
                    {Array.from({ length: review.rating }).map((_, star) => (
                      <Star key={star} className="size-3.5 fill-current" aria-hidden />
                    ))}
                  </div>
                  <p className="mt-5 leading-[1.62] text-cream/78">{review.text}</p>
                  <footer className="mt-6 border-t border-cream/10 pt-4">
                    <p className="font-medium">{review.name}</p>
                    <p className="mt-0.5 text-[0.8125rem] text-cream/60">{review.meta}</p>
                  </footer>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
