import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs lg:text-sm font-normal transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-[#1b84ff]/25 bg-[#1b84ff]/15 text-[#1b84ff]",
        secondary: "border-[#1e2028] bg-[#16181f] text-[#f5f5f5]",
        destructive: "border-[#f8285a]/25 bg-[#f8285a]/15 text-[#f8285a]",
        success: "border-[#17c653]/25 bg-[#17c653]/15 text-[#17c653]",
        warning: "border-amber-500/25 bg-amber-500/15 text-amber-700 dark:text-amber-300",
        outline: "border-[#1e2028] text-[#f5f5f5]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ id, className, variant, ...props }: BadgeProps) {
  return (
    <span
      id={id}
      className={cn("music-school-ui-badge", badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
