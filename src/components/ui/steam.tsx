import { cn } from "@/lib/utils";

const WISPS = [
  { left: "8%", width: "34%", duration: "8.5s", delay: "0s", drift: "14%", peak: 0.34 },
  { left: "34%", width: "28%", duration: "10.5s", delay: "1.6s", drift: "-9%", peak: 0.28 },
  { left: "56%", width: "31%", duration: "9.2s", delay: "3.4s", drift: "11%", peak: 0.24 },
];

/**
 * Пар над горячим печеньем: три размытых пятна с разной фазой.
 * Только transform и opacity — композитор справляется без перерисовки.
 */
export function Steam({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none overflow-hidden", className)}>
      {WISPS.map((wisp, index) => (
        <span
          key={index}
          className="steam-wisp absolute bottom-0 block rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,244,228,0.85),rgba(255,244,228,0)_72%)] blur-[18px]"
          style={
            {
              left: wisp.left,
              width: wisp.width,
              aspectRatio: "1 / 2.4",
              "--steam-duration": wisp.duration,
              "--steam-delay": wisp.delay,
              "--steam-drift": wisp.drift,
              "--steam-peak": wisp.peak,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
