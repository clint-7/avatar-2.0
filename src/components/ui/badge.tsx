import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-violetx-500/30 bg-violetx-500/15 text-violetx-200",
        secondary: "border-white/[0.08] bg-white/[0.05] text-muted-foreground",
        success: "border-emerald-500/30 bg-emerald-500/12 text-emerald-300",
        warning: "border-amber-500/30 bg-amber-500/12 text-amber-300",
        danger: "border-rose-500/30 bg-rose-500/12 text-rose-300",
        info: "border-sky-500/30 bg-sky-500/12 text-sky-300",
        outline: "border-white/[0.12] text-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
