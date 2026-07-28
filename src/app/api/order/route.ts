import { NextResponse } from "next/server";

import { COOKIES } from "@/lib/content";

export const runtime = "nodejs";

type Payload = {
  name?: unknown;
  phone?: unknown;
  address?: unknown;
  comment?: unknown;
  lines?: unknown;
};

const PHONE_RE = /^\+?[0-9\s()-]{10,20}$/;
const MAX_TEXT = 500;

function asText(value: unknown, max = MAX_TEXT) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * Приём заказа. Боевая интеграция (CRM, Telegram-бот) подключается здесь;
 * сейчас заявка валидируется и логируется, чтобы форма была рабочей end-to-end.
 */
export async function POST(request: Request) {
  let payload: Payload;
  try {
    payload = (await request.json()) as Payload;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const name = asText(payload.name, 120);
  const phone = asText(payload.phone, 32);
  const address = asText(payload.address, 300);
  const comment = asText(payload.comment);

  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Укажите имя";
  if (!PHONE_RE.test(phone)) errors.phone = "Проверьте номер телефона";
  if (address.length < 5) errors.address = "Укажите адрес доставки";

  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ ok: false, errors }, { status: 422 });
  }

  // Цену считаем на сервере по собственному прайсу, а не по данным клиента.
  const rawLines = Array.isArray(payload.lines) ? payload.lines : [];
  const lines = rawLines
    .map((line) => {
      if (typeof line !== "object" || line === null) return null;
      const slug = asText((line as { slug?: unknown }).slug, 40);
      const qtyRaw = (line as { qty?: unknown }).qty;
      const qty = typeof qtyRaw === "number" ? Math.floor(qtyRaw) : 0;
      const cookie = COOKIES.find((item) => item.slug === slug);
      if (!cookie || qty < 1 || qty > 99) return null;
      return { slug, qty, price: cookie.price };
    })
    .filter((line): line is { slug: string; qty: number; price: number } => line !== null);

  const total = lines.reduce((sum, line) => sum + line.price * line.qty, 0);

  console.info("[kukis] новая заявка", {
    name,
    phone,
    address,
    comment: comment ? comment.slice(0, 120) : undefined,
    positions: lines.length,
    total,
  });

  return NextResponse.json({ ok: true, total }, { status: 201 });
}
