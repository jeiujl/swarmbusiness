"use client";

import { Switch } from "@/components/ui/switch";
import { setPanels, usePanels } from "./panels";

export function PanelsSwitch({ className }: { className?: string }) {
  const panels = usePanels();
  return (
    <Switch
      label="Light panels"
      checked={panels === "light"}
      onCheckedChange={(light) => setPanels(light ? "light" : "graphite")}
      className={className}
    />
  );
}
