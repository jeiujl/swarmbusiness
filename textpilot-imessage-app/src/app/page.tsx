import { CompanionTray } from "@/components/drawer/CompanionTray";
import { LivePhone } from "@/components/phone/LivePhone";
import { ShareStudio } from "@/components/share/ShareStudio";
import { UnsentText } from "@/components/ui/UnsentText";
import { SCENARIO_ORDER, SCENARIOS } from "@/lib/sim/data";

// STUB: replaced by the landing page.
export default function Home() {
  return (
    <main id="top" className="mx-auto flex max-w-[75rem] gap-10 p-10">
      <div className="flex flex-col items-start gap-2">
        <h1 className="font-display text-hero">Text it. Consider it done.</h1>
        {SCENARIO_ORDER.map((id) => <UnsentText key={id} scenario={id} text={SCENARIOS[id].text} />)}
      </div>
      <LivePhone />
      <CompanionTray />
      <section id="share"><ShareStudio /></section>
    </main>
  );
}
