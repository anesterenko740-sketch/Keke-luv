import { MapPin, Phone, Mail } from "lucide-react";

import { BRAND } from "@/lib/content";
import { Photo } from "@/components/ui/photo";

export function Contacts() {
  return (
    <section id="contacts" className="bg-cream py-24 lg:py-32">
      <div className="shell">
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <p className="eyebrow text-caramel" data-reveal="fade">
              Контакты
            </p>
            <h2 className="display-lg mt-5" data-reveal="up" data-reveal-delay="0.05">
              Заходите,
              <br />
              мы рядом
            </h2>

            <address className="mt-9 space-y-6 not-italic" data-reveal="up" data-reveal-delay="0.1">
              <p className="flex items-start gap-4">
                <MapPin className="mt-1 size-[1.1rem] shrink-0 text-caramel" aria-hidden />
                <span>
                  <span className="block text-[1.0625rem]">{BRAND.address.street}</span>
                  <span className="mt-1 block text-[0.875rem] text-espresso/50">
                    {BRAND.address.district}, {BRAND.address.city}
                  </span>
                </span>
              </p>
              <p className="flex items-center gap-4">
                <Phone className="size-[1.1rem] shrink-0 text-caramel" aria-hidden />
                <a
                  href={`tel:${BRAND.phoneHref}`}
                  className="text-[1.0625rem] tabular-nums underline-offset-[6px] transition-colors duration-300 hover:text-caramel hover:underline"
                >
                  {BRAND.phone}
                </a>
              </p>
              <p className="flex items-center gap-4">
                <Mail className="size-[1.1rem] shrink-0 text-caramel" aria-hidden />
                <a
                  href={`mailto:${BRAND.email}`}
                  className="text-[1.0625rem] underline-offset-[6px] transition-colors duration-300 hover:text-caramel hover:underline"
                >
                  {BRAND.email}
                </a>
              </p>
            </address>

            <table className="mt-10 w-full max-w-[26rem] text-[0.9375rem]" data-reveal="up" data-reveal-delay="0.14">
              <caption className="eyebrow mb-4 text-left text-espresso/40">
                Часы работы
              </caption>
              <tbody>
                {BRAND.hours.map((row) => (
                  <tr key={row.days} className="border-t border-espresso/12">
                    <th scope="row" className="py-3 pr-4 text-left font-normal text-espresso/60">
                      {row.days}
                    </th>
                    <td className="py-3 text-right tabular-nums">{row.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="mt-9 flex flex-wrap gap-2.5" data-reveal="up" data-reveal-delay="0.18">
              {BRAND.socials.map((social) => (
                <li key={social.label}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex rounded-full border border-espresso/18 px-4 py-2 text-[0.8125rem] transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-espresso/50 hover:bg-milk"
                  >
                    {social.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6 lg:col-start-7">
            <div
              className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem] shadow-[var(--shadow-lift)] lg:aspect-[5/4]"
              data-reveal="mask"
            >
              <Photo
                src="/images/process/rack.jpg"
                alt="Свежее печенье остывает на решётке в пекарне на «Флаконе»"
                fill
                sizes="(max-width: 1023px) 92vw, 46vw"
                className="object-cover"
                data-zoom="1.06"
              />
            </div>
            <p className="mt-5 max-w-[46ch] text-[0.875rem] leading-relaxed text-espresso/55">
              Цех отделён от зала стеклом. Лучшее время зайти — с 7:30 до 9:00: как
              раз выходит первая партия, и её обычно дают попробовать.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
