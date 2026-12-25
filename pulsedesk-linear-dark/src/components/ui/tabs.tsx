"use client";

import { RadioGroup, Tabs as Radix } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Tabs = Radix.Root;

export function TabsList({ className, ...props }: ComponentProps<typeof Radix.List>) {
  return (
    <Radix.List
      className={cn(
        "scrollbar-none flex gap-4 overflow-x-auto overflow-y-hidden border-b",
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof Radix.Trigger>) {
  return (
    <Radix.Trigger
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 border-b-2 border-transparent pt-0.5 text-sm font-medium whitespace-nowrap text-ink-2 not-disabled:hover:text-ink focus-visible:rounded-sm focus-visible:-outline-offset-2 disabled:cursor-not-allowed disabled:text-ink-3 data-[state=active]:border-ink data-[state=active]:text-ink pointer-coarse:h-11",
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof Radix.Content>) {
  return <Radix.Content className={cn("focus-visible:outline-offset-4", className)} {...props} />;
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
}

/** A small set of choices where one is always on. Arrow keys move between them. */
export function Segmented<T extends string>({
  label,
  value,
  onValueChange,
  options,
  className,
}: {
  /** Read out, not shown. */
  label: string;
  value: T;
  onValueChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  className?: string;
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(next) => onValueChange(next as T)}
      orientation="horizontal"
      className={cn(
        "scrollbar-none inline-flex max-w-full overflow-x-auto rounded-md border bg-card p-0.5",
        className,
      )}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          className="inline-flex h-6.5 shrink-0 grow items-center justify-center gap-1.5 rounded-sm px-2.5 text-xs font-medium whitespace-nowrap text-ink-2 hover:text-ink focus-visible:-outline-offset-2 data-[state=checked]:bg-selected data-[state=checked]:text-ink pointer-coarse:h-9.5 pointer-coarse:px-3 pointer-coarse:text-sm"
        >
          {option.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
