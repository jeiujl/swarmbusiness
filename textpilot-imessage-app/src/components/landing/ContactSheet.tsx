import { EnvelopeSimpleIcon, PhoneIcon, VideoCameraIcon } from "@phosphor-icons/react/dist/ssr";
import { PilotMark } from "@/components/ui/PilotMark";
import { SITE } from "@/content/site";
import { OpenThread } from "./OpenThread";
import { QrCode } from "./QrCode";

/** What an iPhone shows when you open the contact card. The parts that can work here, work. */
export function ContactSheet() {
  return (
    <div className="landing-sheet">
      <span className="landing-sheet-grabber" />
      <PilotMark size={68} />
      <p className="landing-sheet-name">{SITE.name}</p>

      <ul className="landing-sheet-actions">
        <li>
          <OpenThread className="landing-sheet-action">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true">
              <path d="M12 3.2c-5.4 0-9.7 3.5-9.7 7.9 0 2.6 1.5 4.9 3.9 6.3.1 1.2-.5 2.4-1.5 3.3-.2.2-.1.6.2.6 2 0 3.8-.8 5-2.1.7.1 1.4.2 2.1.2 5.4 0 9.7-3.6 9.7-8 0-4.7-4.3-8.2-9.7-8.2Z" />
            </svg>
            message
          </OpenThread>
        </li>
        {/* There is nobody to call. They are here because the real sheet has them. */}
        {[
          { label: "call", Icon: PhoneIcon },
          { label: "video", Icon: VideoCameraIcon },
          { label: "mail", Icon: EnvelopeSimpleIcon },
        ].map(({ label, Icon }) => (
          <li key={label} aria-hidden="true">
            <span className="landing-sheet-action" data-off>
              <Icon size={21} weight="fill" />
              {label}
            </span>
          </li>
        ))}
      </ul>

      <div className="landing-sheet-cell">
        <span>mobile</span>
        <p className="tabular-nums">{SITE.phoneDisplay}</p>
        <span>Demo number. Texts won’t arrive yet.</span>
      </div>
      <div className="landing-sheet-save">
        <QrCode className="landing-qr" />
        <p>
          <a href="/api/contact">Add to Contacts</a>
          <span>or point your phone’s camera at the code</span>
        </p>
      </div>
    </div>
  );
}
