import * as React from "react";
import { cn } from "@/lib/utils";

const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ id, className, ...props }, ref) => (
    <div
      id={id}
      ref={ref}
      className={cn(
        "music-school-ui-card rounded-xl border border-[#1e2028] bg-[#111217] text-[#f5f5f5]",
        className
      )}
      {...props}
    />
  )
);
Card.displayName = "Card";

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ id, className, ...props }, ref) => (
    <div
      id={id}
      ref={ref}
      className={cn("music-school-ui-card__header flex flex-col space-y-1.5 p-5", className)}
      {...props}
    />
  )
);
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ id, className, ...props }, ref) => (
    <h3
      id={id}
      ref={ref}
      className={cn("music-school-ui-card__title text-base font-normal leading-none tracking-tight", className)}
      {...props}
    />
  )
);
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ id, className, ...props }, ref) => (
    <p
      id={id}
      ref={ref}
      className={cn("music-school-ui-card__description text-xs lg:text-sm text-muted-foreground", className)}
      {...props}
    />
  )
);
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ id, className, ...props }, ref) => (
    <div
      id={id}
      ref={ref}
      className={cn("music-school-ui-card__content p-5 pt-0", className)}
      {...props}
    />
  )
);
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ id, className, ...props }, ref) => (
    <div
      id={id}
      ref={ref}
      className={cn("music-school-ui-card__footer flex items-center justify-between border-t border-border p-5 pt-3", className)}
      {...props}
    />
  )
);
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
