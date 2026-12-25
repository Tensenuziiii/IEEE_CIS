import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  ({ className, invalid, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "h-11 w-full rounded-xl border border-ink/10 bg-white/90 px-3.5 text-sm text-ink shadow-[inset_0_1px_2px_rgb(11_26_44/0.05)] outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-azure focus:ring-4 focus:ring-azure/15 disabled:opacity-60",
        invalid && "border-danger/60 focus:border-danger focus:ring-danger/10",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  ({ className, invalid, children, ...props }, ref) => (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "h-11 w-full appearance-none rounded-xl border border-ink/10 bg-white/90 bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%235b6b80%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:14px] bg-[right_12px_center] bg-no-repeat px-3.5 pr-9 text-sm text-ink outline-none focus:border-azure focus:ring-4 focus:ring-azure/15",
        invalid && "border-danger/60",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
Select.displayName = "Select";
