import { REASONS } from "@/lib/content";
import { Photo } from "@/components/ui/photo";

/**
 * «Почему мы». Редакционный список с липкой колонкой кадра:
 * читается сверху вниз, а фотография держит внимание сбоку.
 */
export function Reasons() {
  return (
    <section id="reasons" className="bg-espresso py-24 text-cream lg:py-36">
      <div className="shell">
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-32">
              <p className="eyebrow text-gold" data-reveal="fade">
                Почему у нас
              </p>
              <h2 className="display-lg mt-5" data-reveal="up" data-reveal-delay="0.06">
                Пять вещей,
                <br />
                на которых мы
                <br />
                не экономим
              </h2>
              <p
                className="lede mt-6 max-w-[26rem] text-cream/60"
                data-reveal="up"
                data-reveal-delay="0.12"
              >
                Ни один из этих пунктов не делает производство дешевле. Каждый делает
                печенье лучше — поэтому все пять на месте.
              </p>

              <div
                className="relative mt-10 hidden aspect-[4/5] overflow-hidden rounded-[1.5rem] lg:block"
                data-reveal="mask"
                data-reveal-delay="0.16"
              >
                <Photo
                  src="/images/process/chocolate.jpg"
                  alt="Куски тёмного бельгийского шоколада перед замесом"
                  fill
                  sizes="38vw"
                  className="object-cover"
                  data-zoom="1.08"
                />
              </div>
            </div>
          </div>

          <ol className="lg:col-span-6 lg:col-start-7">
            {REASONS.map((reason, index) => (
              <li
                key={reason.index}
                className="grid grid-cols-[2.5rem_1fr] gap-x-5 border-t border-cream/12 py-8 first:border-t-0 first:pt-0 sm:grid-cols-[3.5rem_1fr] sm:gap-x-8 lg:py-10"
                data-reveal="up"
                data-reveal-delay={String(index * 0.04)}
              >
                <span className="mt-1.5 text-[0.75rem] tracking-[0.18em] text-gold/70 tabular-nums">
                  {reason.index}
                </span>
                <div>
                  <h3 className="display-sm">{reason.title}</h3>
                  <p className="mt-3.5 max-w-[46ch] leading-[1.62] text-cream/62">
                    {reason.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
