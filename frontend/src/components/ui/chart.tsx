"use client";

import * as React from "react";
import type { TooltipContentProps } from "recharts";
import * as RechartsPrimitive from "recharts";

import { cn } from "@/lib/utils";

type ChartConfigEntry = {
  label?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  color?: string;
  formatter?: (value: number | string, entry?: unknown) => React.ReactNode;
};

type ChartConfig = Record<string, ChartConfigEntry>;

type ChartContextProps = { config: ChartConfig };

const ChartContext = React.createContext<ChartContextProps | null>(null);

function useChart() {
  const context = React.useContext(ChartContext);
  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />");
  }
  return context;
}

const ChartContainer = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    config: ChartConfig;
    children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>["children"];
  }
>(({ id, className, children, config, ...props }, ref) => {
  const chartId = id ?? "music-school-ui-chart";
  const palette = ["#1b84ff", "#17c653", "#f6c000", "#f8285a", "#a855f7", "#14b8a6", "#9a9cae"];
  const styleBlock = palette
    .map((color, index) => `--color-chart-${index + 1}: ${color};`)
    .join(" ");
  return (
    <ChartContext.Provider value={{ config }}>
      <div
        id={id}
        data-chart={chartId}
        ref={ref}
        className={cn(
          "music-school-ui-chart flex aspect-video justify-center text-xs lg:text-sm [&_.recharts-cartesian-axis-tick_text]:fill-[#6b6e7f] [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-[#1e2028] [&_.recharts-curve.recharts-tooltip-cursor]:stroke-[#2b2d38] [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-none [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-[#1e2028] [&_.recharts-radial-bar-background-sector]:fill-[#16181f] [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-[#1b1c22] [&_.recharts-reference-line_[stroke='#ccc']]:stroke-[#1e2028] [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-sector]:outline-none [&_.recharts-surface]:outline-none",
          className
        )}
        {...props}
      >
        <style
          id={`${chartId}-vars`}
          className="music-school-ui-chart__vars"
          dangerouslySetInnerHTML={{
            __html: `#${chartId.replace(/^#?/, "")} {${styleBlock}}`,
          }}
        />
        <RechartsPrimitive.ResponsiveContainer
          id={`${chartId}-responsive`}
          className="music-school-ui-chart__responsive"
        >
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
});
ChartContainer.displayName = "ChartContainer";

type TooltipEntry = NonNullable<TooltipContentProps["payload"]>[number] & {
  dataKey?: string | number;
  name?: string;
  value?: number | string | (number | string)[];
  color?: string;
  payload?: Record<string, unknown>;
};

type LegendEntry = {
  value?: string | number;
  color?: string;
  dataKey?: string | number;
};

const ChartTooltip = RechartsPrimitive.Tooltip;

const ChartTooltipContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    active?: boolean;
    payload?: TooltipEntry[];
    label?: string | number;
    hideLabel?: boolean;
    hideIcon?: boolean;
    nameKey?: string;
    labelFormatter?: (label: string | number | undefined, payload: TooltipEntry[]) => React.ReactNode;
    color?: string;
    labelClassName?: string;
  }
>(
  (
    {
      active,
      payload,
      label,
      className,
      hideLabel = false,
      hideIcon = false,
      nameKey,
      labelFormatter,
      color,
      labelClassName,
      ...props
    },
    ref
  ) => {
    const { config } = useChart();

    if (!active || !payload?.length) {
      return null;
    }

    const tooltipLabel = hideLabel
      ? null
      : labelFormatter
        ? labelFormatter(label, payload)
        : label;

    return (
      <div
        ref={ref}
        id="music-school-ui-chart-tooltip"
        className={cn(
          "music-school-ui-chart__tooltip rounded-lg border border-[#1e2028] bg-[#111217] px-3 py-2 text-xs text-[#f5f5f5] shadow-xl",
          className
        )}
        {...props}
      >
        {tooltipLabel != null && tooltipLabel !== "" ? (
          <div
            id="music-school-ui-chart-tooltip-label"
            className={cn(
              "music-school-ui-chart__tooltip-label mb-1.5 font-normal text-[#f5f5f5]",
              labelClassName
            )}
          >
            {tooltipLabel}
          </div>
        ) : null}
        <div
          id="music-school-ui-chart-tooltip-body"
          className="music-school-ui-chart__tooltip-body grid gap-1.5"
        >
          {payload.map((item, index) => {
            const dynamicKey = nameKey
              ? (item as unknown as Record<string, unknown>)[nameKey]
              : undefined;
            const rawKey = String(dynamicKey ?? item.dataKey ?? item.name ?? "");
            const cfg = config[rawKey];
            const name = cfg?.label ?? rawKey;
            const rawValue = Array.isArray(item.value) ? item.value[0] : item.value;
            const value = cfg?.formatter
              ? cfg.formatter((rawValue as number | string) ?? 0, item)
              : String(rawValue ?? "");

            return (
              <div
                key={`${rawKey}-${index}`}
                id={`music-school-ui-chart-tooltip-row-${index}`}
                className="music-school-ui-chart__tooltip-row flex items-center justify-between gap-3"
              >
                <div
                  id={`music-school-ui-chart-tooltip-name-${index}`}
                  className="music-school-ui-chart__tooltip-name flex items-center gap-1.5"
                >
                  {!hideIcon && (
                    <span
                      id={`music-school-ui-chart-tooltip-dot-${index}`}
                      className="music-school-ui-chart__tooltip-dot h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: color ?? item.color }}
                    />
                  )}
                  {cfg?.icon ? (
                    <cfg.icon
                      className="music-school-ui-chart__tooltip-icon"
                    />
                  ) : null}
                  <span
                    id={`music-school-ui-chart-tooltip-text-${index}`}
                    className="music-school-ui-chart__tooltip-text text-[#9a9cae]"
                  >
                    {name}
                  </span>
                </div>
                <strong
                  id={`music-school-ui-chart-tooltip-value-${index}`}
                  className="music-school-ui-chart__tooltip-value font-normal tabular-nums text-[#f5f5f5]"
                >
                  {value}
                </strong>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);
ChartTooltipContent.displayName = "ChartTooltipContent";

const ChartLegend = RechartsPrimitive.Legend;

const ChartLegendContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    payload?: LegendEntry[];
    verticalAlign?: string;
    hideIcon?: boolean;
    nameKey?: string;
  }
>(
  (
    { className, hideIcon = false, payload, verticalAlign = "bottom", nameKey },
    ref
  ) => {
    const { config } = useChart();
    if (!payload?.length) {
      return null;
    }
    return (
      <div
        ref={ref}
        id="music-school-ui-chart-legend"
        className={cn(
          "music-school-ui-chart__legend flex items-center justify-center gap-4",
          verticalAlign === "top" ? "pb-3" : "pt-3",
          className
        )}
      >
        {payload.map((item, index) => {
          const dynamicKey = nameKey
            ? (item as unknown as Record<string, unknown>)[nameKey]
            : undefined;
          const rawKey = String(dynamicKey ?? item.dataKey ?? item.value ?? "");
          const cfg = config[rawKey];
          return (
            <div
              key={`${rawKey}-${index}`}
              id={`music-school-ui-chart-legend-item-${index}`}
              className="music-school-ui-chart__legend-item flex items-center gap-1.5"
            >
              {!hideIcon && (
                <span
                  id={`music-school-ui-chart-legend-dot-${index}`}
                  className="music-school-ui-chart__legend-dot h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: item.color }}
                />
              )}
              {cfg?.icon ? (
                <cfg.icon className="music-school-ui-chart__legend-icon" />
              ) : null}
              <span
                id={`music-school-ui-chart-legend-text-${index}`}
                className="music-school-ui-chart__legend-text text-[#9a9cae]"
              >
                {cfg?.label ?? item.value}
              </span>
            </div>
          );
        })}
      </div>
    );
  }
);
ChartLegendContent.displayName = "ChartLegendContent";

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  useChart,
  type ChartConfig,
};
