"use client";

import * as React from "react";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { Minus, Plus, ShoppingBag, X } from "lucide-react";

import { BRAND, COOKIES } from "@/lib/content";
import { cn, formatPrice, plural } from "@/lib/utils";
import { useCart } from "@/components/providers/cart";
import { Button } from "@/components/ui/button";
import { blurFor } from "@/lib/images";

export function CartDrawer() {
  const { isOpen, close, lines, total, count, setQty, remove, clear } = useCart();
  const freeLeft = Math.max(0, BRAND.freeDeliveryFrom - total);

  return (
    <Dialog.Root open={isOpen} onOpenChange={(next) => (next ? null : close())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-ink/55 backdrop-blur-[2px] data-[state=open]:animate-[veil-in_320ms_ease-out]" />
        <Dialog.Content
          className={cn(
            "fixed inset-y-0 right-0 z-[81] flex w-full max-w-[27rem] flex-col bg-milk text-espresso shadow-[0_0_80px_rgba(21,11,6,0.4)]",
            "data-[state=open]:animate-[drawer-in_420ms_cubic-bezier(0.22,1,0.36,1)]",
            "data-[state=closed]:animate-[drawer-out_280ms_cubic-bezier(0.66,0,0.34,1)]",
          )}
        >
          <div className="flex items-center justify-between border-b border-espresso/10 px-6 py-5">
            <Dialog.Title className="display-sm">Ваш заказ</Dialog.Title>
            <Dialog.Close
              className="grid size-10 place-items-center rounded-full border border-espresso/15 transition-colors duration-300 hover:bg-espresso/5"
              aria-label="Закрыть корзину"
            >
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            Список выбранного печенья с количеством и суммой заказа.
          </Dialog.Description>

          {lines.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
              <span className="grid size-16 place-items-center rounded-full bg-cream text-caramel">
                <ShoppingBag className="size-6" aria-hidden />
              </span>
              <p className="text-espresso/60">
                Пока пусто. Начните с классического — его берут чаще всего.
              </p>
              <Button variant="outline" size="sm" onClick={close} asChild>
                <a href="#catalog">Выбрать вкус</a>
              </Button>
            </div>
          ) : (
            <>
              <ul className="flex-1 divide-y divide-espresso/8 overflow-y-auto overscroll-contain px-6">
                {lines.map((line) => {
                  const cookie = COOKIES.find((item) => item.slug === line.slug);
                  if (!cookie) return null;
                  return (
                    <li key={line.slug} className="flex gap-4 py-5">
                      <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-cream">
                        <Image
                          src={cookie.image}
                          alt=""
                          fill
                          sizes="80px"
                          className="object-cover"
                          placeholder={blurFor(cookie.image) ? "blur" : "empty"}
                          blurDataURL={blurFor(cookie.image)}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{cookie.name}</p>
                        <p className="mt-0.5 text-[0.8125rem] text-espresso/62">
                          {BRAND.weightGrams} г · {formatPrice(cookie.price)}
                        </p>
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1 rounded-full border border-espresso/15">
                            <button
                              type="button"
                              onClick={() => setQty(line.slug, line.qty - 1)}
                              className="grid size-8 place-items-center rounded-full transition-colors duration-200 hover:bg-espresso/6"
                              aria-label={`Уменьшить количество: ${cookie.name}`}
                            >
                              <Minus className="size-3.5" aria-hidden />
                            </button>
                            <span className="min-w-6 text-center text-[0.875rem] tabular-nums">
                              {line.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => setQty(line.slug, line.qty + 1)}
                              className="grid size-8 place-items-center rounded-full transition-colors duration-200 hover:bg-espresso/6"
                              aria-label={`Увеличить количество: ${cookie.name}`}
                            >
                              <Plus className="size-3.5" aria-hidden />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => remove(line.slug)}
                            className="text-[0.8125rem] text-espresso/60 underline-offset-4 transition-colors duration-200 hover:text-berry hover:underline"
                          >
                            Убрать
                          </button>
                        </div>
                      </div>
                      <p className="shrink-0 text-[0.9375rem] font-medium tabular-nums">
                        {formatPrice(cookie.price * line.qty)}
                      </p>
                    </li>
                  );
                })}
              </ul>

              <div className="space-y-4 border-t border-espresso/10 bg-cream/60 px-6 py-6">
                {freeLeft > 0 ? (
                  <p className="text-[0.8125rem] text-espresso/60">
                    До бесплатной доставки — {formatPrice(freeLeft)}
                  </p>
                ) : (
                  <p className="text-[0.8125rem] text-caramel">Доставка бесплатная</p>
                )}
                <div className="flex items-baseline justify-between">
                  <span className="text-espresso/60">
                    {count} {plural(count, ["печенье", "печенья", "печений"])}
                  </span>
                  <span className="display-sm tabular-nums">{formatPrice(total)}</span>
                </div>
                <Button size="lg" className="w-full" asChild onClick={close}>
                  <a href="#order">Оформить заказ</a>
                </Button>
                <button
                  type="button"
                  onClick={clear}
                  className="w-full text-center text-[0.8125rem] text-espresso/60 underline-offset-4 transition-colors duration-200 hover:text-espresso hover:underline"
                >
                  Очистить корзину
                </button>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
