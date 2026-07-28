import { Photo } from "@/components/ui/photo";

/**
 * Аппетит. Второй экран не продаёт — он усиливает желание,
 * поэтому здесь почти нет текста и очень много кадра.
 */
export function Taste() {
  return (
    <section id="taste" className="paper relative overflow-hidden bg-milk py-24 lg:py-36">
      <div className="shell">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6 lg:col-start-1">
            <div
              className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem] shadow-[var(--shadow-plate)] sm:aspect-[16/11]"
              data-reveal="mask"
            >
              <Photo
                src="/images/about.jpg"
                alt="Три вида печенья на пергаменте с какао-пылью и крошками"
                fill
                sizes="(max-width: 1023px) 92vw, 46vw"
                className="object-cover"
                data-zoom="1.09"
              />
            </div>
          </div>

          <div className="lg:col-span-5 lg:col-start-8">
            <p className="eyebrow text-caramel" data-reveal="fade">
              Момент разлома
            </p>

            <h2 className="display-lg mt-5" data-reveal="up" data-reveal-delay="0.06">
              Внутри должно
              <br />
              <span className="text-caramel">тянуться.</span>
            </h2>

            <div
              className="lede mt-7 space-y-5 text-espresso/70"
              data-reveal="up"
              data-reveal-delay="0.14"
            >
              <p>
                Настоящее нью-йоркское печенье проверяется одним движением: его ломают
                пополам. Если внутри сухо и рассыпается — это песочное печенье. Если
                тянется шоколадная нить — всё сделано правильно.
              </p>
              <p>
                Мы держим края хрустящими, а центр — почти сырым. Ради этого печенье
                достают из печи на минуту раньше, чем кажется правильным, и дают ему
                дойти на решётке.
              </p>
            </div>

            <p
              className="mt-9 border-l-2 border-caramel/40 pl-5 font-display text-[1.25rem] leading-[1.35] text-espresso lg:text-[1.4rem]"
              data-reveal="up"
              data-reveal-delay="0.2"
            >
              «Если печенье не пачкает пальцы, значит, шоколада в нём мало».
              <span className="mt-2 block font-sans text-[0.75rem] tracking-[0.16em] text-espresso/45 uppercase">
                Правило, которое висит у нас в цехе
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
