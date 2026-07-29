import { BRAND, NAV } from "@/lib/content";
import { Wordmark } from "@/components/layout/wordmark";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-ink text-cream">
      <div className="shell py-14 lg:py-16">
        <div className="flex flex-col gap-12 lg:flex-row lg:justify-between">
          <div>
            <Wordmark className="h-8 w-auto" />
            <p className="mt-6 max-w-[30ch] text-[0.875rem] leading-relaxed text-cream/60">
              Пекарня нью-йоркского печенья. Печём каждый день с семи утра на
              «Флаконе».
            </p>
          </div>

          <div className="grid gap-10 sm:grid-cols-3 lg:gap-16">
            <nav aria-label="Навигация в подвале">
              <h2 className="eyebrow text-cream/60">Разделы</h2>
              <ul className="mt-5 space-y-2.5">
                {NAV.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="text-[0.9375rem] text-cream/70 underline-offset-4 transition-colors duration-300 hover:text-cream hover:underline"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <div>
              <h2 className="eyebrow text-cream/60">Связаться</h2>
              <ul className="mt-5 space-y-2.5 text-[0.9375rem] text-cream/70">
                <li>
                  <a
                    href={`tel:${BRAND.phoneHref}`}
                    className="tabular-nums underline-offset-4 transition-colors duration-300 hover:text-cream hover:underline"
                  >
                    {BRAND.phone}
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${BRAND.email}`}
                    className="underline-offset-4 transition-colors duration-300 hover:text-cream hover:underline"
                  >
                    {BRAND.email}
                  </a>
                </li>
                <li className="text-cream/60">{BRAND.address.street}</li>
              </ul>
            </div>

            <div>
              <h2 className="eyebrow text-cream/60">Мы здесь</h2>
              <ul className="mt-5 space-y-2.5 text-[0.9375rem] text-cream/70">
                {BRAND.socials.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      className="underline-offset-4 transition-colors duration-300 hover:text-cream hover:underline"
                    >
                      {social.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-cream/12 pt-7 text-[0.75rem] text-cream/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {BRAND.legalName}. Все права защищены.
          </p>
          <p>
            Информация на сайте не является публичной офертой. Состав и калорийность
            указаны на упаковке.
          </p>
        </div>
      </div>
    </footer>
  );
}
