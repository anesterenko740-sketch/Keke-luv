"use client";

import { useEffect } from "react";

/**
 * Движение грузится лениво.
 *
 * GSAP + ScrollTrigger + Lenis — это ~46 КБ и почти секунда работы
 * основного потока. На критическом пути им делать нечего: первый экран
 * анимируется чистым CSS, а библиотеки подтягиваются в простое, когда
 * страница уже интерактивна.
 *
 * Класс `motion` вешает инлайн-скрипт в <head> ещё до первой отрисовки,
 * поэтому `[data-reveal]` прячется без мигания — и остаётся видимым,
 * если скрипты не выполнились вовсе.
 */
export function Motion() {
  useEffect(() => {
    if (!document.documentElement.classList.contains("motion")) return;

    let dispose: (() => void) | undefined;
    let cancelled = false;

    const boot = async () => {
      const [{ gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
        import("lenis"),
      ]);
      if (cancelled) return;

      gsap.registerPlugin(ScrollTrigger);

      // --- инерционный скролл на одном тикере с анимациями -----------------
      const lenis = new Lenis({
        duration: 1.05,
        easing: (t: number) => 1 - Math.pow(1 - t, 3),
        lerp: 0.11,
        touchMultiplier: 1.6,
        syncTouch: false,
      });
      lenis.on("scroll", ScrollTrigger.update);
      const raf = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);

      const onClick = (event: MouseEvent) => {
        const link = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>(
          'a[href^="#"]',
        );
        if (!link) return;
        const id = link.getAttribute("href");
        if (!id || id === "#") return;
        const node = document.querySelector(id);
        if (!node) return;
        event.preventDefault();
        lenis.scrollTo(node as HTMLElement, { offset: -80, duration: 1.2 });
        window.history.replaceState(null, "", id);
      };
      document.addEventListener("click", onClick);

      // --- появление блоков по data-атрибутам ------------------------------
      const ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((node) => {
          const kind = node.dataset.reveal || "up";
          const delay = Number(node.dataset.revealDelay ?? 0);
          const scrollTrigger = { trigger: node, start: "top 88%", once: true };

          if (kind === "lines") {
            gsap.set(node, { opacity: 1 });
            gsap.fromTo(
              Array.from(node.children) as HTMLElement[],
              { yPercent: 108, opacity: 0 },
              {
                yPercent: 0,
                opacity: 1,
                duration: 1.05,
                ease: "expo.out",
                stagger: 0.075,
                delay,
                scrollTrigger,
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
                scrollTrigger,
              },
            );
            return;
          }

          if (kind === "scale") {
            gsap.fromTo(
              node,
              { opacity: 0, scale: 0.94 },
              { opacity: 1, scale: 1, duration: 1.15, ease: "expo.out", delay, scrollTrigger },
            );
            return;
          }

          gsap.fromTo(
            node,
            { opacity: 0, y: kind === "fade" ? 0 : 26 },
            { opacity: 1, y: 0, duration: 0.95, ease: "expo.out", delay, scrollTrigger },
          );
        });

        // Параллакс: слой едет медленнее полосы прокрутки.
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
          gsap.fromTo(
            node,
            { scale: 1 },
            {
              scale: Number(node.dataset.zoom ?? 1.1),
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

      // Горизонтальная лента производства: пин только на широких экранах.
      const track = document.getElementById("process-track");
      const pinned = document.getElementById("process-pin");
      const progress = document.getElementById("process-progress");
      let media: gsap.MatchMedia | undefined;

      if (track && pinned) {
        media = gsap.matchMedia();
        media.add("(min-width: 1024px)", () => {
          const distance = () => track.scrollWidth - window.innerWidth + 96;
          const tween = gsap.to(track, {
            x: () => -distance(),
            ease: "none",
            scrollTrigger: {
              trigger: pinned,
              start: "top top",
              end: () => `+=${distance() + window.innerHeight * 0.35}`,
              pin: true,
              scrub: 0.8,
              invalidateOnRefresh: true,
              anticipatePin: 1,
              onUpdate: (self) => {
                if (progress) progress.style.transform = `scaleX(${self.progress})`;
              },
            },
          });
          return () => {
            tween.scrollTrigger?.kill();
            tween.kill();
            gsap.set(track, { clearProps: "transform" });
          };
        });
      }

      const onLoad = () => ScrollTrigger.refresh();
      window.addEventListener("load", onLoad);

      dispose = () => {
        window.removeEventListener("load", onLoad);
        document.removeEventListener("click", onClick);
        media?.revert();
        ctx.revert();
        gsap.ticker.remove(raf);
        lenis.destroy();
      };
    };

    const idle =
      window.requestIdleCallback?.bind(window) ??
      ((cb: IdleRequestCallback) => window.setTimeout(() => cb({} as IdleDeadline), 200));
    const handle = idle(() => void boot(), { timeout: 1600 });

    return () => {
      cancelled = true;
      if (window.cancelIdleCallback && typeof handle === "number") {
        window.cancelIdleCallback(handle);
      }
      dispose?.();
    };
  }, []);

  return null;
}
