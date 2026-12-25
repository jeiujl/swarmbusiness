import { SIMULATION_LABEL } from "@/lib/labels";

/** The line every conversation in the product has to carry. PhoneFrame and Transcript include it. */
export function SimulationNote() {
  return (
    <p className="border-t border-line px-3 py-2 text-center text-xs text-muted">
      {SIMULATION_LABEL}
    </p>
  );
}
