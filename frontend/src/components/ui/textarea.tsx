import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ id, className, ...props }, ref) => {
    return (
      <textarea
        id={id}
        className={cn(
          "music-school-ui-textarea flex min-h-[84px] w-full rounded-lg border border-input bg-secondary px-3 py-2 text-xs lg:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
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
