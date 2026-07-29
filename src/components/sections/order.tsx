"use client";

import * as React from "react";
import { ArrowUpRight, Check, Loader2 } from "lucide-react";

import { BRAND, COOKIES } from "@/lib/content";
import { cn, formatPrice, plural } from "@/lib/utils";
import { useCart } from "@/components/providers/cart";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Textarea } from "@/components/ui/field";

type Errors = Partial<Record<"name" | "phone" | "address", string>>;

const PHONE_RE = /^\+?[0-9\s()-]{10,20}$/;

function validate(data: { name: string; phone: string; address: string }): Errors {
  const errors: Errors = {};
  if (data.name.trim().length < 2) errors.name = "Как к вам обращаться?";
  if (!PHONE_RE.test(data.phone.trim())) errors.phone = "Проверьте номер телефона";
  if (data.address.trim().length < 5) errors.address = "Куда привезти заказ?";
  return errors;
}

export function Order() {
  const { lines, total, count, clear } = useCart();
  const [errors, setErrors] = React.useState<Errors>({});
  const [status, setStatus] = React.useState<"idle" | "sending" | "done" | "error">("idle");
  const [fallback, setFallback] = React.useState("");
  const formRef = React.useRef<HTMLFormElement>(null);

  const delivery = total >= BRAND.freeDeliveryFrom || total === 0 ? 0 : 390;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = {
      name: String(form.get("name") ?? ""),
      phone: String(form.get("phone") ?? ""),
      address: String(form.get("address") ?? ""),
      comment: String(form.get("comment") ?? ""),
    };

    const found = validate(data);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const firstKey = Object.keys(found)[0];
      formRef.current?.querySelector<HTMLInputElement>(`[name="${firstKey}"]`)?.focus();
      return;
    }

    setStatus("sending");
    try {
      const response = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, lines, total }),
      });
      // Хостинги с SPA-редиректом отвечают 200 и HTML на любой путь.
      // Без этой проверки форма отрапортует об успехе и потеряет заказ.
      const type = response.headers.get("content-type") ?? "";
      if (!response.ok || !type.includes("application/json")) {
        throw new Error("нет обработчика заявок");
      }
      const result: unknown = await response.json();
      if (!(typeof result === "object" && result !== null && "ok" in result && result.ok)) {
        throw new Error("обработчик не подтвердил приём");
      }
      setStatus("done");
      clear();
      formRef.current?.reset();
    } catch {
      // Статическая сборка без бэкенда или сеть упала: заявку не теряем —
      // отдаём человеку телефон и готовое сообщение в Telegram.
      setFallback(
        [
          `Заказ с сайта. ${data.name}, ${data.phone}.`,
          `Адрес: ${data.address}.`,
          lines.length
            ? `Состав: ${lines
                .map((line) => {
                  const cookie = COOKIES.find((item) => item.slug === line.slug);
                  return cookie ? `${cookie.name} × ${line.qty}` : null;
                })
                .filter(Boolean)
                .join(", ")}.`
            : "",
          data.comment ? `Комментарий: ${data.comment}` : "",
        ]
          .filter(Boolean)
          .join(" "),
      );
      setStatus("error");
    }
  }

  return (
    <section id="order" className="dark-warm relative overflow-hidden py-24 text-cream lg:py-36">
      <div className="shell">
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <p className="eyebrow text-gold" data-reveal="fade">
              Оформление
            </p>
            <h2 className="display-lg mt-5" data-reveal="up" data-reveal-delay="0.05">
              Пока оно
              <br />
              <span className="text-gold">ещё тёплое</span>
            </h2>
            <p
              className="lede mt-6 max-w-[32rem] text-cream/65"
              data-reveal="up"
              data-reveal-delay="0.1"
            >
              Оставьте телефон — перезвоним в течение десяти минут, уточним время и
              отправим курьера с ближайшей партии. Оплата после подтверждения.
            </p>

            <dl
              className="mt-10 space-y-4 border-t border-cream/15 pt-7 text-[0.9375rem]"
              data-reveal="up"
              data-reveal-delay="0.14"
            >
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-cream/68">
                  {count > 0
                    ? `${count} ${plural(count, ["печенье", "печенья", "печений"])}`
                    : "Корзина пуста"}
                </dt>
                <dd className="tabular-nums">{formatPrice(total)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-cream/68">Доставка</dt>
                <dd className="tabular-nums">
                  {delivery === 0 ? "бесплатно" : formatPrice(delivery)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-cream/15 pt-4">
                <dt className="text-cream/68">Итого</dt>
                <dd className="display-sm tabular-nums">{formatPrice(total + delivery)}</dd>
              </div>
            </dl>

            {count > 0 ? (
              <ul className="mt-6 space-y-1.5 text-[0.8125rem] text-cream/60">
                {lines.map((line) => {
                  const cookie = COOKIES.find((item) => item.slug === line.slug);
                  if (!cookie) return null;
                  return (
                    <li key={line.slug}>
                      {cookie.name} × {line.qty}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-6 text-[0.8125rem] text-cream/60">
                Можно оформить заявку и без корзины — соберём набор по телефону.
              </p>
            )}
          </div>

          <div className="lg:col-span-6 lg:col-start-7">
            {status === "done" ? (
              <div
                className="flex h-full min-h-[22rem] flex-col items-start justify-center rounded-[1.5rem] border border-cream/15 bg-ink/40 p-10"
                role="status"
              >
                <span className="grid size-14 place-items-center rounded-full bg-gold text-ink">
                  <Check className="size-6" aria-hidden />
                </span>
                <h3 className="display-md mt-7">Приняли</h3>
                <p className="mt-4 max-w-[34ch] text-cream/65">
                  Перезвоним в течение десяти минут с номера {BRAND.phone}. Если
                  торопитесь — наберите сами, ответим быстрее.
                </p>
                <Button
                  variant="outline"
                  className="mt-8 text-cream"
                  onClick={() => setStatus("idle")}
                >
                  Оформить ещё один
                </Button>
              </div>
            ) : (
              <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-8">
                <div className="grid gap-8 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="order-name" className="text-cream/68">
                      Имя
                    </Label>
                    <Input
                      id="order-name"
                      name="name"
                      autoComplete="name"
                      placeholder="Анна"
                      className="mt-2 text-cream placeholder:text-cream/50"
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? "err-name" : undefined}
                    />
                    <FieldError id="err-name">{errors.name}</FieldError>
                  </div>

                  <div>
                    <Label htmlFor="order-phone" className="text-cream/68">
                      Телефон
                    </Label>
                    <Input
                      id="order-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="+7 900 000-00-00"
                      className="mt-2 text-cream placeholder:text-cream/50"
                      aria-invalid={Boolean(errors.phone)}
                      aria-describedby={errors.phone ? "err-phone" : undefined}
                    />
                    <FieldError id="err-phone">{errors.phone}</FieldError>
                  </div>
                </div>

                <div>
                  <Label htmlFor="order-address" className="text-cream/68">
                    Адрес доставки
                  </Label>
                  <Input
                    id="order-address"
                    name="address"
                    autoComplete="street-address"
                    placeholder="Улица, дом, квартира"
                    className="mt-2 text-cream placeholder:text-cream/50"
                    aria-invalid={Boolean(errors.address)}
                    aria-describedby={errors.address ? "err-address" : undefined}
                  />
                  <FieldError id="err-address">{errors.address}</FieldError>
                </div>

                <div>
                  <Label htmlFor="order-comment" className="text-cream/68">
                    Комментарий — необязательно
                  </Label>
                  <Textarea
                    id="order-comment"
                    name="comment"
                    rows={3}
                    placeholder="Ко времени, без орехов, позвонить заранее"
                    className="mt-2 text-cream placeholder:text-cream/50"
                  />
                </div>

                <div className="flex flex-col gap-5 pt-2 sm:flex-row sm:items-center sm:justify-between">
                  <Button
                    type="submit"
                    size="lg"
                    variant="cream"
                    disabled={status === "sending"}
                    className={cn(status === "sending" && "pointer-events-none")}
                  >
                    {status === "sending" ? (
                      <>
                        Отправляем
                        <Loader2 className="animate-spin" aria-hidden />
                      </>
                    ) : (
                      <>
                        Оформить заказ
                        <ArrowUpRight aria-hidden />
                      </>
                    )}
                  </Button>
                  <p className="max-w-[30ch] text-[0.75rem] leading-relaxed text-cream/60">
                    Нажимая кнопку, вы соглашаетесь на обработку персональных данных.
                  </p>
                </div>

                {status === "error" ? (
                  <div role="alert" className="rounded-2xl border border-gold/30 bg-ink/40 p-5">
                    <p className="text-[0.9375rem] text-gold">
                      Не получилось отправить заявку с сайта.
                    </p>
                    <p className="mt-2 text-[0.875rem] text-cream/70">
                      Заказ не потерян — позвоните или отправьте его в Telegram,
                      сообщение уже собрано.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Button asChild size="sm" variant="cream">
                        <a href={`tel:${BRAND.phoneHref}`}>{BRAND.phone}</a>
                      </Button>
                      <Button asChild size="sm" variant="outline" className="text-cream">
                        <a
                          href={`https://t.me/share/url?url=${encodeURIComponent(BRAND.url)}&text=${encodeURIComponent(fallback)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Отправить в Telegram
                        </a>
                      </Button>
                    </div>
                  </div>
                ) : null}
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
