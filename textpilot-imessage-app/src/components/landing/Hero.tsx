import { CompanionButton } from "@/components/drawer/CompanionButton";
import { CompanionTray } from "@/components/drawer/CompanionTray";
import { LivePhone } from "@/components/phone/LivePhone";
import { SITE } from "@/content/site";
import { AddToContacts } from "./AddToContacts";
import { HeroStage } from "./HeroStage";
import { JoinForm } from "./JoinForm";
import { Presets } from "./Presets";
import "./hero.css";

/** The words, the phone and six texts waiting to be sent. In the DOM they run in the order a phone shows them. */
export function Hero() {
  return (
    <HeroStage>
      <div className="landing-hero-words">
        <h1 className="landing-h1 font-display text-hero">
          {SITE.tagline.split(/(?<=\.)\s/).map((line) => (
            <span key={line} className="block">
              {line}{" "}
            </span>
          ))}
        </h1>
        <p className="text-lede text-balance text-ink-2">An assistant in your contacts that books, reminds, splits the bill and remembers.</p>
      </div>
      <div id="thread" tabIndex={-1} className="landing-hero-phone outline-none">
        <div className="landing-hero-tray">
          <CompanionTray />
        </div>
        <LivePhone className="landing-hero-live" />
      </div>
      <div className="landing-hero-companion">
        <CompanionButton />
      </div>
      <div className="landing-hero-join" data-solid>
        <JoinForm source="hero" />
        <AddToContacts />
      </div>
      <p className="landing-hero-hint text-body text-ink-2">
        <span className="font-medium text-ink">Or just try it.</span> Tap a text and the phone answers.
      </p>
      <Presets className="landing-hero-presets" />
    </HeroStage>
  );
}
