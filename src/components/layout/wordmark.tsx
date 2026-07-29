import { cn } from "@/lib/utils";

/**
 * Логотип набран Prata и подписан курсивом — знак живёт в той же
 * типографической системе, что и заголовки.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("block", className)}>
      <span className="flex h-full flex-col justify-center leading-none">
        <span
          className="font-display text-[1.35em] leading-none tracking-[-0.02em] lowercase"
          aria-hidden
        >
          кукис
        </span>
        <span
          className="mt-[0.28em] text-[0.36em] leading-none font-medium tracking-[0.30em] text-current/70 uppercase"
          aria-hidden
        >
          нью-йоркское печенье
        </span>
      </span>
      <span className="sr-only">КУКИС — нью-йоркское печенье</span>
    </span>
  );
}
