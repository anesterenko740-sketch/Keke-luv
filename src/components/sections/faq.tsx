import { FAQ as ITEMS, BRAND } from "@/lib/content";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function Faq() {
  return (
    <section id="faq" className="bg-milk py-24 lg:py-32">
      <div className="shell">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-32">
              <p className="eyebrow text-caramel" data-reveal="fade">
                Вопросы
              </p>
              <h2 className="display-lg mt-5" data-reveal="up" data-reveal-delay="0.05">
                Коротко
                <br />и по делу
              </h2>
              <p
                className="mt-6 max-w-[26rem] text-espresso/60"
                data-reveal="up"
                data-reveal-delay="0.1"
              >
                Не нашли свой вопрос — напишите в Telegram или позвоните, отвечаем
                с 8 утра.
              </p>
              <a
                href={`tel:${BRAND.phoneHref}`}
                className="mt-5 inline-block text-[1.0625rem] tabular-nums underline-offset-[6px] transition-colors duration-300 hover:text-caramel hover:underline"
                data-reveal="up"
                data-reveal-delay="0.14"
              >
                {BRAND.phone}
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 lg:col-start-6">
            <Accordion type="single" collapsible className="border-b border-espresso/15">
              {ITEMS.map((item, index) => (
                <AccordionItem key={item.q} value={`faq-${index}`}>
                  <AccordionTrigger index={String(index + 1).padStart(2, "0")}>
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent>
                    <p className="leading-[1.68]">{item.a}</p>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </div>
    </section>
  );
}
