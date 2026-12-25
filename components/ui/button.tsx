import { cva, type VariantProps } from "class-variance-authority";

/** shadcn/ui-style button variants, shared by <TactileButton>. */
export const buttonVariants = cva(
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-[background-color,box-shadow,color] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 touch-manipulation",
  {
    variants: {
      variant: {
        primary:
          "bg-gradient-to-br from-cobalt to-azure text-white shadow-[0_10px_30px_-10px_rgb(0_98_155/0.6),inset_0_1px_0_rgb(255_255_255/0.25)] hover:shadow-[0_14px_36px_-10px_rgb(2_132_199/0.7),inset_0_1px_0_rgb(255_255_255/0.3)]",
        secondary: "glass text-ink hover:bg-white",
        outline: "border border-cobalt/25 bg-white/60 text-cobalt hover:bg-cobalt-50",
        ghost: "text-ink-soft hover:bg-cobalt-50 hover:text-cobalt",
        amber: "bg-amber text-white shadow-[0_10px_30px_-12px_rgb(217_119_6/0.7)] hover:bg-[#c26a05]",
        danger: "bg-danger text-white hover:bg-[#9a1c13]",
      },
      size: {
        sm: "h-9 px-4 text-sm",
        md: "h-11 px-5 text-sm",
        lg: "h-13 px-7 text-base",
        icon: "size-10",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;
