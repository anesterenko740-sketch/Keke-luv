import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";

import { cn } from "@/lib/utils";

export const Label = React.forwardRef<
  React.ComponentRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn(
      "eyebrow block text-current/70 transition-colors duration-300",
      className,
    )}
    {...props}
  />
));
Label.displayName = "Label";

const fieldBase = [
  "w-full rounded-none border-0 border-b border-current/25 bg-transparent",
  "px-0 py-3 text-[1.0625rem] text-current placeholder:text-current/45",
  "transition-colors duration-300 outline-none",
  "focus:border-current/70 focus-visible:outline-none",
  "aria-[invalid=true]:border-berry",
].join(" ");

export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(fieldBase, className)} {...props} />
  ),
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(fieldBase, "resize-none", className)} {...props} />
  ),
);
Textarea.displayName = "Textarea";

export function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-[0.8125rem] text-berry">
      {children}
    </p>
  );
}
