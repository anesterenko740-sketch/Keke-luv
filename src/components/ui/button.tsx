import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "group relative inline-flex items-center justify-center gap-2.5 overflow-hidden",
    "rounded-full font-medium whitespace-nowrap select-none",
    "transition-[transform,background-color,color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
    "will-change-transform active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:size-[1.05em] [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        primary:
          "bg-caramel text-milk shadow-[0_10px_30px_-12px_rgba(120,74,32,0.75)] hover:bg-cocoa hover:shadow-[0_18px_44px_-14px_rgba(64,35,23,0.7)]",
        cream:
          "bg-cream text-espresso hover:bg-milk shadow-[0_10px_30px_-14px_rgba(21,11,6,0.5)]",
        outline:
          "border border-current/25 text-current hover:border-current/60 hover:bg-current/5",
        ghost: "text-current hover:bg-current/8",
        link: "rounded-none px-0 underline-offset-[6px] hover:underline",
      },
      size: {
        sm: "h-10 px-5 text-[0.8125rem]",
        md: "h-12 px-6 text-[0.875rem]",
        lg: "h-[3.375rem] px-8 text-[0.9375rem]",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), "glint", className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
