import Link from "next/link";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { PilotMark } from "@/components/ui/PilotMark";
import { SITE } from "@/content/site";
import { cn } from "@/lib/cn";
import { LINKS } from "./links";
import { NavWatch } from "./NavWatch";
import { WRAP } from "./wrap";
import "./nav.css";

/** The slim bar on every page. On a page with no conversation, say where its skip link goes instead. */
export function Nav({ skip = { href: "#thread", label: "Skip to the conversation" } }: { skip?: { href: string; label: string } }) {
  return (
    <>
      <a href={skip.href} className="landing-skip">
        {skip.label}
      </a>
      <NavWatch />
      <header id="nav" className="landing-nav" data-over="false" data-quiet="true">
        <div className={cn(WRAP, "flex h-full items-center gap-1")}>
          <Link href="/" className="-ml-1.5 flex h-11 items-center gap-2.5 rounded-full px-1.5 text-body font-semibold">
            <PilotMark size={26} />
            {SITE.name}
          </Link>
          <nav aria-label="Main" className="ml-6 hidden md:block">
            <ul className="flex">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="flex h-11 items-center rounded-full px-3 text-small text-ink-2 transition-colors hover:text-ink">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle className="size-11 lg:size-9" />
            <Link href="/#waitlist" className="landing-nav-join">
              Join<span className="hidden sm:inline">&nbsp;the waitlist</span>
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
