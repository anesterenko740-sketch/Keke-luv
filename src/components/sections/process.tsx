"use client";

import * as React from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { STEPS } from "@/lib/content";
import { Photo } from "@/components/ui/photo";

/**
 * Производство. На десктопе секция «прилипает», а семь шагов
 * едут горизонтально — вертикальная прокрутка читается как лента цеха.
 * На узких экранах это обычный вертикальный список: никакого пина.
 */
export function Process() {
  const sectionRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLOListElement>(null);
  const progressRef = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      ScrollTrigger.matchMedia({
        "(min-width: 1024px)": () => {
          const track = trackRef.current;
          const section = sectionRef.current;
          if (!track || !section) return;

          const distance = () => track.scrollWidth - window.innerWidth + 96;

          const tween = gsap.to(track, {
            x: () => -distance(),
            ease: "none",
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: () => `+=${distance() + window.innerHeight * 0.35}`,
              pin: true,
              scrub: 0.8,
              invalidateOnRefresh: true,
              anticipatePin: 1,
              onUpdate: (self) => {
                if (progressRef.current) {
                  progressRef.current.style.transform = `scaleX(${self.progress})`;
                }
              },
            },
          });

          return () => {
            tween.scrollTrigger?.kill();
            tween.kill();
            gsap.set(track, { clearProps: "transform" });
          };
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section id="process" className="bg-cream text-espresso">
      <div ref={sectionRef} className="relative overflow-hidden lg:h-[100svh]">
        <div className="shell flex h-full flex-col justify-center py-24 lg:justify-start lg:pt-[7.5rem] lg:pb-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-[42rem]">
              <p className="eyebrow text-caramel" data-reveal="fade">
                Производство · семь шагов
              </p>
              <h2 className="display-md mt-4 lg:mt-5" data-reveal="up" data-reveal-delay="0.05">
                От муки до коробки —
                <br />
                тридцать восемь часов
              </h2>
            </div>
            <p
              className="max-w-[28ch] text-espresso/60"
              data-reveal="up"
              data-reveal-delay="0.1"
            >
              Тридцать шесть из них печенье просто лежит в холоде. Именно они и решают
              всё остальное.
            </p>
          </div>

          <ol
            ref={trackRef}
            className="mt-12 flex w-max snap-x snap-mandatory gap-5 overflow-x-auto pb-4 lg:mt-10 lg:snap-none lg:overflow-visible lg:pb-0"
          >
            {STEPS.map((step) => (
              <li
                key={step.index}
                className="w-[78vw] shrink-0 snap-start sm:w-[52vw] lg:w-[25rem]"
              >
                <article className="group h-full">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[1.25rem] bg-sand lg:aspect-[16/11]">
                    <Photo
                      src={step.image}
                      alt={step.alt}
                      fill
                      sizes="(max-width: 639px) 78vw, (max-width: 1023px) 52vw, 25rem"
                      className="object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                    />
                    <span className="absolute top-4 left-4 rounded-full bg-ink/70 px-3 py-1 text-[0.6875rem] tracking-[0.16em] text-cream tabular-nums backdrop-blur-sm">
                      {step.index}
                    </span>
                  </div>
                  <h3 className="display-sm mt-5">{step.title}</h3>
                  <p className="mt-3 max-w-[42ch] text-[0.875rem] leading-[1.6] text-espresso/62">
                    {step.body}
                  </p>
                </article>
              </li>
            ))}
          </ol>

          <div className="mt-auto hidden h-px w-full bg-espresso/12 lg:block">
            <span
              ref={progressRef}
              className="block h-px origin-left scale-x-0 bg-caramel"
            />
          </div>
          <p className="mt-5 text-[0.75rem] tracking-[0.16em] text-espresso/35 uppercase lg:hidden">
            Листайте вбок →
          </p>
        </div>
      </div>
    </section>
  );
}
