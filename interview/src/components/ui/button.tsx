"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "md-press inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-[13px] font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8] disabled:pointer-events-none disabled:opacity-45 select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[#1a1917] text-white hover:bg-[#33302c] border border-[#1a1917]",
        accent:
          "bg-[#b84a27] text-white hover:bg-[#9f3d1e] border border-[#b84a27]",
        outline:
          "border border-[#cfc7b8] bg-white text-[#1a1917] hover:bg-[#efeae0]/50 hover:border-[#a89f8f]",
        ghost: "text-[#57534e] hover:bg-[#efeae0] hover:text-[#1a1917]",
        subtle:
          "bg-[#efeae0]/70 border border-[#e5dfd3] text-[#1a1917] hover:bg-[#efeae0]",
        destructive:
          "bg-red-600/10 border border-red-500/30 text-red-700 hover:bg-red-600/20",
        danger: "bg-red-600 text-white hover:bg-red-700",
      },
      size: {
        default: "h-8 px-3",
        sm: "h-7 px-2.5 text-xs",
        lg: "h-10 px-5 text-sm",
        icon: "h-8 w-8",
        iconSm: "h-7 w-7",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export { buttonVariants };
