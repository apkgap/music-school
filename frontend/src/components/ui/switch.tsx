"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";

import { cn } from "@/lib/utils";

type SwitchProps = React.ComponentPropsWithoutRef<
  typeof SwitchPrimitive.Root
> & {
  thumbId?: string;
  thumbClassName?: string;
};

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitive.Root>,
  SwitchProps
>(({ id, className, thumbId, thumbClassName, ...props }, ref) => (
  <SwitchPrimitive.Root
    id={id}
    ref={ref}
    className={cn(
      "music-school-ui-switch inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-[#1e2028] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b84ff]/60 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-transparent data-[state=checked]:bg-[#1b84ff] data-[state=unchecked]:bg-[#2a2c38]",
      className
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb
      id={thumbId ?? (id ? `${id}-thumb` : "music-school-ui-switch-thumb")}
      className={cn(
        "music-school-ui-switch__thumb pointer-events-none block h-5 w-5 rounded-full bg-[#f5f5f5] shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0",
        thumbClassName
      )}
    />
  </SwitchPrimitive.Root>
));
Switch.displayName = "Switch";

export { Switch };
