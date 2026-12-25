import { Suspense } from "react";
import { SimulatorScreen } from "@/features/simulator/simulator-screen";
import { SimulatorSkeleton } from "@/features/simulator/simulator-skeleton";

export default function SimulatorPage() {
  // Which call is picked comes from the address, and a page that reads it needs a boundary to stay static.
  return (
    <Suspense fallback={<SimulatorSkeleton />}>
      <SimulatorScreen />
    </Suspense>
  );
}
