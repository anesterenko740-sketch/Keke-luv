"use client";

import * as React from "react";

import { BRAND } from "@/lib/content";

function nextBatchLabel(now: Date) {
  const hour = now.getHours();
  const minute = now.getMinutes();
  const upcoming = BRAND.batches.find((h) => h > hour || (h === hour && minute === 0));

  if (!upcoming) return "Первая партия завтра в 07:00";

  if (upcoming === hour) return "Партия выходит из печи прямо сейчас";

  const minutesLeft = (upcoming - hour) * 60 - minute;
  if (minutesLeft <= 60) return `Следующая партия через ${minutesLeft} мин`;
  return `Следующая партия в ${String(upcoming).padStart(2, "0")}:00`;
}

/**
 * Живой счётчик партий: печь работает по расписанию, и посетитель
 * видит, насколько свежим будет его заказ.
 */
export function NextBatch() {
  const [label, setLabel] = React.useState<string | null>(null);

  React.useEffect(() => {
    const update = () => setLabel(nextBatchLabel(new Date()));
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="relative flex size-1.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" />
        <span className="relative inline-flex size-1.5 rounded-full bg-current" />
      </span>
      <span suppressHydrationWarning>{label ?? "Печём с 7:00 до 19:00"}</span>
    </span>
  );
}
