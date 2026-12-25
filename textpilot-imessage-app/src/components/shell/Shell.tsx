import { CompanionSheet } from "@/components/drawer/CompanionSheet";
import { ThreadDock } from "@/components/phone/ThreadDock";

/** Everything that floats above every page. */
export function Shell() {
  return (
    <>
      <ThreadDock />
      <CompanionSheet />
    </>
  );
}
