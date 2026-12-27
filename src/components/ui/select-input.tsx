import * as React from "react";
import { cn } from "@/lib/utils";

/** Styled native select. Simple, accessible and works without JS. */
const SelectInput = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex h-10 w-full appearance-none rounded-xl border border-white/[0.1] bg-surface-800 bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%239fa1ba%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:14px] bg-[right_0.85rem_center] bg-no-repeat px-3.5 py-2 pr-9 text-sm text-foreground focus-visible:border-violetx-500/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violetx-500/25 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
SelectInput.displayName = "SelectInput";

export { SelectInput };
