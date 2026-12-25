import Link from "next/link";
import { ChosenPlan } from "./ChosenPlan";
import { JoinForm } from "./JoinForm";
import { QrCode } from "./QrCode";
import { Section } from "./Section";
import "./waitlist.css";

/** The one centred moment. Everything the page has been leading up to, and nothing else. */
export function Waitlist() {
  return (
    <Section id="waitlist" fog data-solid>
      <div className="landing-last">
        <h2 className="font-display text-hero">
          <span className="inline-block">One text and it’s</span> <span className="inline-block">off your mind.</span>
        </h2>
        <p className="mt-7 max-w-[24em] text-lede text-balance text-ink-2">Leave your email and we’ll write when there’s a place for you.</p>
        <JoinForm source="waitlist" fog className="landing-last-form">
          <ChosenPlan />
          <p className="landing-last-note">
            We’ll only use it for this.{" "}
            <Link href="/privacy" className="landing-link">
              Privacy
            </Link>
          </p>
        </JoinForm>
        <div className="landing-last-save">
          <QrCode className="landing-last-qr" />
          <p>
            <strong>Or save the number.</strong>
            <span>Point your phone’s camera at the code.</span>
            <a href="/api/contact" className="landing-link">
              Add to Contacts
            </a>
          </p>
        </div>
      </div>
    </Section>
  );
}
