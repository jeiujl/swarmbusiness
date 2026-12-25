import type { ReactNode } from "react";
import { Lamp } from "@/components/ui/lamp";
import { cn } from "@/lib/cn";
import { count } from "@/lib/format";
import { PROSPECT_STAGE_LABEL, PROSPECT_STAGE_LAMP } from "@/lib/labels";
import { PROSPECT_STAGES, type ProspectStage } from "@/lib/types";

export interface StageButtonsProps {
  /** Names the set: "Stage". */
  label: string;
  /** The one held down, if any. */
  value: ProspectStage | null;
  onChange: (stage: ProspectStage) => void;
  /** Puts the number of shops at each stage on its button. */
  counts?: Record<ProspectStage, number>;
  className?: string;
}

/** The four stages as keys. One can be held down. */
export function StageButtons({ label, value, onChange, counts, className }: StageButtonsProps) {
  return (
    <div role="group" aria-label={label} className={cn("grid grid-cols-2 gap-1.5", className)}>
      {PROSPECT_STAGES.map((stage) => (
        <Key key={stage} pressed={value === stage} onPress={() => onChange(stage)}>
          {!counts && <Lamp tone={PROSPECT_STAGE_LAMP[stage]} size="sm" />}
          {PROSPECT_STAGE_LABEL[stage]}
          {counts && (
            <span className="text-muted tabular-nums max-md:ml-auto">{count(counts[stage])}</span>
          )}
        </Key>
      ))}
    </div>
  );
}

/** A small key that stays down. */
export function Key({
  pressed,
  onPress,
  children,
}: {
  pressed: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-sm border px-2.5 whitespace-nowrap transition-colors duration-100 pointer-coarse:h-11 pointer-coarse:px-3",
        pressed
          ? "border-navy-950 bg-steel-100 font-medium inset-ring inset-ring-navy-950"
          : "border-edge bg-field hover:bg-hover",
      )}
    >
      {children}
    </button>
  );
}

/** Where one shop stands, for its row in the list. */
export function StageTag({ stage, className }: { stage: ProspectStage; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs whitespace-nowrap", className)}>
      <Lamp tone={PROSPECT_STAGE_LAMP[stage]} size="sm" />
      {PROSPECT_STAGE_LABEL[stage]}
    </span>
  );
}
