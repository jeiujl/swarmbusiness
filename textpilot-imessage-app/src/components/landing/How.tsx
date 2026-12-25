import { UnsentText } from "@/components/ui/UnsentText";
import { MESSY_TEXTS } from "@/content/landing";
import { ContactSheet } from "./ContactSheet";
import { LockScreen } from "./LockScreen";
import { OpenThread } from "./OpenThread";
import { WRAP } from "./wrap";
import "./landing.css";
import "./how.css";

/** One sentence, and under each part of it the thing it's talking about. */
export function How() {
  return (
    <section id="how" className="landing-band overflow-clip bg-fog pt-24 md:pt-36">
      <div className={WRAP}>
        <h2 className="font-display text-title">
          {["Save the number,", "text it,", "get on with your day."].map((part) => (
            <span key={part}>
              <span className="inline-block">{part}</span>{" "}
            </span>
          ))}
        </h2>
        <ol className="landing-steps">
          <li className="landing-step">
            <p>
              <strong>There’s nothing to install.</strong> TextPilot is a contact, like anyone else you text.
            </p>
            <ContactSheet />
          </li>
          <li className="landing-step">
            <p>
              <strong>Write it how you’d write it.</strong> Lower case, typos and half sentences are fine.
            </p>
            <div className="landing-messy">
              <ul aria-label="Texts to try">
                {MESSY_TEXTS.map((text) => (
                  <li key={text}>
                    <UnsentText text={text} />
                  </li>
                ))}
              </ul>
              <OpenThread typing className="landing-messy-field">
                <span aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                    <path d="M12 5.5v13M5.5 12h13" />
                  </svg>
                </span>
                <span>Or type your own</span>
              </OpenThread>
            </div>
          </li>
          <li className="landing-step">
            <p>
              <strong>It texts when it’s time.</strong> Until then, you don’t have to think about it.
            </p>
            <LockScreen />
          </li>
        </ol>
      </div>
    </section>
  );
}
