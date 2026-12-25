import { Booking } from "@/components/booking";
import { Calculator } from "@/components/calculator";
import { DocumentDesk } from "@/components/document-desk";
import { Hero } from "@/components/editorial/hero";
import { Positioning } from "@/components/editorial/positioning";
import { Questions } from "@/components/editorial/questions";
import { Rates } from "@/components/editorial/rates";
import { Work } from "@/components/editorial/work";
import { LeadDesk } from "@/components/lead-desk";

export default function Page() {
  return (
    <>
      <Hero />
      <Positioning />
      <LeadDesk />
      <DocumentDesk />
      <Work />
      <Rates />
      <Calculator />
      <Booking />
      <Questions />
    </>
  );
}
