"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Один сканер вместо десятка клиентских компонентов: секции остаются
 * серверными, а анимации навешиваются по data-атрибутам.
 *
 *   data-reveal="up | fade | mask | lines | scale"
 *   data-reveal-delay="0.15"
 *   data-parallax="0.12"       — доля высоты блока
 *   data-zoom="1.12"           — масштаб фотографии на скролле
 */
export function ScrollAnimations() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      document.documentElement.classList.add("js-off");
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const nodes = gsap.utils.toArray<HTMLElement>("[data-reveal]");

      nodes.forEach((node) => {
        const kind = node.dataset.reveal || "up";
        const delay = Number(node.dataset.revealDelay ?? 0);
        const trigger: ScrollTrigger.Vars = {
          trigger: node,
          start: "top 88%",
          once: true,
        };

        if (kind === "lines") {
          const children = Array.from(node.children) as HTMLElement[];
          gsap.set(node, { opacity: 1 });
          gsap.fromTo(
            children,
            { yPercent: 108, opacity: 0 },
            {
              yPercent: 0,
              opacity: 1,
              duration: 1.05,
              ease: "expo.out",
              stagger: 0.075,
              delay,
              scrollTrigger: trigger,
            },
          );
          return;
        }

        if (kind === "mask") {
          gsap.fromTo(
            node,
            { opacity: 1, clipPath: "inset(0% 0% 100% 0%)" },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              duration: 1.4,
              ease: "expo.out",
              delay,
              scrollTrigger: trigger,
            },
          );
          return;
        }

        if (kind === "scale") {
          gsap.fromTo(
            node,
            { opacity: 0, scale: 0.94 },
            {
              opacity: 1,
              scale: 1,
              duration: 1.15,
              ease: "expo.out",
              delay,
              scrollTrigger: trigger,
            },
          );
          return;
        }

        gsap.fromTo(
          node,
          { opacity: 0, y: kind === "fade" ? 0 : 26 },
          {
            opacity: 1,
            y: 0,
            duration: 0.95,
            ease: "expo.out",
            delay,
            scrollTrigger: trigger,
          },
        );
      });

      // Параллакс: сдвигаем слой медленнее полосы прокрутки.
      gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((node) => {
        const amount = Number(node.dataset.parallax ?? 0.12);
        gsap.fromTo(
          node,
          { yPercent: -amount * 100 },
          {
            yPercent: amount * 100,
            ease: "none",
            scrollTrigger: {
              trigger: node.parentElement ?? node,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      });

      // Медленный наезд на фотографию — «дыхание» кадра.
      gsap.utils.toArray<HTMLElement>("[data-zoom]").forEach((node) => {
        const to = Number(node.dataset.zoom ?? 1.1);
        gsap.fromTo(
          node,
          { scale: 1 },
          {
            scale: to,
            ease: "none",
            scrollTrigger: {
              trigger: node.parentElement ?? node,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      });
    });

    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener("load", onLoad);

    return () => {
      window.removeEventListener("load", onLoad);
      ctx.revert();
    };
  }, []);

  return null;
}
