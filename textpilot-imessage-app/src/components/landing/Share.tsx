import { ShareStudio } from "@/components/share/ShareStudio";
import { Section } from "./Section";

export function Share() {
  return (
    <Section id="share" fog data-solid>
      <h2 className="font-display text-title">Better than a screenshot.</h2>
      <p className="mt-5 mb-12 max-w-[30em] text-lede text-balance text-ink-2 md:mb-16">Send someone the moment it worked, as a picture, a short video or a link they can play back.</p>
      <ShareStudio />
    </Section>
  );
}
