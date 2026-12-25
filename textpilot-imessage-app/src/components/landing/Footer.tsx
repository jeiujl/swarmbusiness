import Link from "next/link";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { PilotMark } from "@/components/ui/PilotMark";
import { SITE } from "@/content/site";
import { LINKS } from "./links";
import { WRAP } from "./wrap";
import "./footer.css";

export function Footer() {
  return (
    <footer className="landing-foot bg-fog">
      <div className={WRAP}>
        <div className="landing-foot-top">
          <Link href="/" className="landing-foot-home" aria-label={`${SITE.name}, top of the page`}>
            <PilotMark size={26} />
          </Link>
          <nav aria-label="Footer">
            <ul>
              {[...LINKS, { href: "/privacy", label: "Privacy" }].map(({ href, label }) => (
                <li key={href}>
                  <Link href={href}>{label}</Link>
                </li>
              ))}
              <li>
                <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
              </li>
            </ul>
          </nav>
          <ThemeToggle className="landing-foot-theme" />
        </div>
        <div className="landing-foot-small">
          <p>This is a demo. The people, places and prices in the thread are made up.</p>
          <p>iPhone, iMessage and Apple are trademarks of Apple Inc. TextPilot isn’t affiliated with or endorsed by Apple.</p>
        </div>
      </div>
    </footer>
  );
}
