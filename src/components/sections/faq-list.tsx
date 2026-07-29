"use client";

import dynamic from "next/dynamic";

import { FAQ as ITEMS } from "@/lib/content";

// Аккордеон живёт ниже сгиба и открывается по клику — Radix подгружается
// отдельным чанком, а до него список остаётся статичным и читаемым.
const Accordion = dynamic(() =>
  import("@/components/ui/accordion").then((m) => m.Accordion),
);
const AccordionItem = dynamic(() =>
  import("@/components/ui/accordion").then((m) => m.AccordionItem),
);
const AccordionTrigger = dynamic(() =>
  import("@/components/ui/accordion").then((m) => m.AccordionTrigger),
);
const AccordionContent = dynamic(() =>
  import("@/components/ui/accordion").then((m) => m.AccordionContent),
);

export function FaqList() {
  return (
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
  );
}
