import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ id, className, type, ...props }, ref) => {
    return (
      <input
        id={id}
        type={type}
        className={cn(
          "music-school-ui-input flex h-10 w-full rounded-lg border border-input bg-secondary px-3 py-2 text-xs lg:text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
