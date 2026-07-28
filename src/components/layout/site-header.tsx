"use client";

import * as React from "react";
import { Menu, Phone, ShoppingBag, X } from "lucide-react";

import { BRAND, NAV } from "@/lib/content";
import { cn } from "@/lib/utils";
import { useCart } from "@/components/providers/cart";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/layout/wordmark";

export function SiteHeader() {
  const [solid, setSolid] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const { count, open, hydrated, lastAdded } = useCart();

  React.useEffect(() => {
    const hero = document.getElementById("hero-sentinel");
    if (!hero) {
      setSolid(true);
      return;
    }

    // Шапка становится плотной ровно тогда, когда низ героя уходит
    // под её нижнюю кромку: над тёмным кадром она остаётся прозрачной.
    let frame = 0;
    const measure = () => {
      frame = 0;
      const header = 88;
      setSolid(hero.getBoundingClientRect().bottom <= header);
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  React.useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <header
        data-solid={solid}
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
          solid
            ? "bg-milk/92 text-espresso shadow-[0_1px_0_rgba(36,20,13,0.10),0_14px_40px_-28px_rgba(36,20,13,0.5)] backdrop-blur-xl"
            : "bg-transparent text-cream",
        )}
      >
        <div className="shell flex h-[4.5rem] items-center justify-between gap-6 lg:h-[5.25rem]">
          <a
            href="#top"
            className="shrink-0 transition-opacity duration-300 hover:opacity-70"
            aria-label={`${BRAND.name} — на главную`}
          >
            <Wordmark className="h-6 w-auto lg:h-[1.75rem]" />
          </a>

          <nav aria-label="Основная навигация" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {NAV.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="group relative block px-3.5 py-2 text-[0.875rem] transition-colors duration-300"
                  >
                    <span className="relative">
                      {item.label}
                      <span className="absolute -bottom-0.5 left-0 h-px w-full origin-right scale-x-0 bg-current transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:origin-left group-hover:scale-x-100" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <a
              href={`tel:${BRAND.phoneHref}`}
              className="hidden items-center gap-2 px-3 py-2 text-[0.875rem] tabular-nums transition-opacity duration-300 hover:opacity-70 xl:inline-flex"
            >
              <Phone className="size-4" aria-hidden />
              {BRAND.phone}
            </a>

            <button
              type="button"
              onClick={open}
              className={cn(
                "relative grid size-11 place-items-center rounded-full border border-current/20 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-current/50 hover:bg-current/5",
                lastAdded && "scale-110 border-current/60",
              )}
              aria-label={
                hydrated && count > 0 ? `Корзина, товаров: ${count}` : "Корзина, пусто"
              }
            >
              <ShoppingBag className="size-[1.15rem]" aria-hidden />
              {hydrated && count > 0 ? (
                <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-caramel px-1 text-[0.6875rem] leading-5 font-semibold text-milk tabular-nums">
                  {count}
                </span>
              ) : null}
            </button>

            <Button
              asChild
              size="sm"
              variant={solid ? "primary" : "cream"}
              className="hidden sm:inline-flex"
            >
              <a href="#order">Заказать</a>
            </Button>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="grid size-11 place-items-center rounded-full border border-current/20 transition-colors duration-300 hover:bg-current/5 lg:hidden"
              aria-label="Открыть меню"
              aria-expanded={menuOpen}
            >
              <Menu className="size-5" aria-hidden />
            </button>
          </div>
        </div>
      </header>

      {menuOpen ? (
        <div
          className="fixed inset-0 z-[70] flex flex-col bg-ink text-cream lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Меню"
        >
          <div className="shell flex h-[4.5rem] shrink-0 items-center justify-between">
            <Wordmark className="h-6 w-auto" />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="grid size-11 place-items-center rounded-full border border-cream/20 transition-colors duration-300 hover:bg-cream/10"
              aria-label="Закрыть меню"
              autoFocus
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <nav className="shell flex flex-1 flex-col justify-center" aria-label="Мобильная навигация">
            <ul className="space-y-1">
              {NAV.map((item, index) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="display-md flex items-baseline gap-5 py-3 transition-colors duration-300 hover:text-gold"
                  >
                    <span className="font-sans text-[0.6875rem] tracking-[0.2em] text-cream/35 tabular-nums">
                      0{index + 1}
                    </span>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="shell space-y-4 pb-10">
            <Button asChild variant="cream" size="lg" className="w-full">
              <a href="#order" onClick={() => setMenuOpen(false)}>
                Заказать печенье
              </a>
            </Button>
            <a
              href={`tel:${BRAND.phoneHref}`}
              className="block text-center text-[0.9375rem] text-cream/65 tabular-nums"
            >
              {BRAND.phone}
            </a>
          </div>
        </div>
      ) : null}
    </>
  );
}
