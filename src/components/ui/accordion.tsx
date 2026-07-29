"use client";

import * as React from "react";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { Plus } from "lucide-react";

import { cn } from "@/lib/utils";

const Accordion = AccordionPrimitive.Root;

const AccordionItem = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Item>
>(({ className, ...props }, ref) => (
  <AccordionPrimitive.Item
    ref={ref}
    className={cn("border-t border-espresso/15", className)}
    {...props}
  />
));
AccordionItem.displayName = "AccordionItem";

const AccordionTrigger = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Trigger> & { index?: string }
>(({ className, children, index, ...props }, ref) => (
  <AccordionPrimitive.Header className="flex">
    <AccordionPrimitive.Trigger
      ref={ref}
      className={cn(
        "group flex flex-1 items-start gap-5 py-6 text-left transition-colors duration-300 sm:gap-8 sm:py-7",
        "hover:text-caramel",
        className,
      )}
      {...props}
    >
      {index ? (
        <span className="mt-1.5 shrink-0 font-sans text-[0.6875rem] tracking-[0.18em] text-espresso/65 tabular-nums">
          {index}
        </span>
      ) : null}
      <span className="display-sm flex-1 pr-4">{children}</span>
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border border-current/25 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:border-current/60 group-data-[state=open]:rotate-45 group-data-[state=open]:bg-caramel group-data-[state=open]:text-milk">
        <Plus className="size-4" aria-hidden />
      </span>
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>
));
AccordionTrigger.displayName = "AccordionTrigger";

const AccordionContent = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <AccordionPrimitive.Content
    ref={ref}
    className="overflow-hidden data-[state=closed]:animate-[acc-up_320ms_cubic-bezier(0.22,1,0.36,1)] data-[state=open]:animate-[acc-down_380ms_cubic-bezier(0.22,1,0.36,1)]"
    {...props}
  >
    <div className={cn("max-w-[62ch] pb-8 text-espresso/70 sm:pl-[3.75rem]", className)}>
      {children}
    </div>
  </AccordionPrimitive.Content>
));
AccordionContent.displayName = "AccordionContent";

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
