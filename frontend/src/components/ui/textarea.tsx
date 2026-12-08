import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ id, className, ...props }, ref) => {
    return (
      <textarea
        id={id}
        className={cn(
          "music-school-ui-textarea flex min-h-[84px] w-full rounded-lg border border-[#1e2028] bg-[#16181f] px-3 py-2 text-xs lg:text-sm text-[#f5f5f5] placeholder:text-[#6b6e7f] focus-visible:outline-none focus-visible:border-[#1b84ff] focus-visible:ring-1 focus-visible:ring-[#1b84ff] disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
