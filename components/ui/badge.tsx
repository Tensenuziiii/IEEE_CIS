import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none [&_svg]:size-3",
  {
    variants: {
      tone: {
        cobalt: "bg-cobalt-50 text-cobalt ring-1 ring-cobalt/15",
        azure: "bg-azure-50 text-[#035f8f] ring-1 ring-azure/20",
        amber: "bg-amber-50 text-[#9a4f00] ring-1 ring-amber/25",
        neutral: "bg-white/80 text-ink-soft ring-1 ring-ink/10",
        success: "bg-emerald-50 text-success ring-1 ring-success/20",
      },
    },
    defaultVariants: { tone: "cobalt" },
  },
);

export function Badge({ className, tone, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
