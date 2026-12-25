import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { SectionLink } from "@/components/ui/section-link";

/** Placeholder. Owned by the chrome build. */
export function SiteHeader() {
  return (
    <header className="page flex h-20 items-center justify-between">
      <Link href="/" aria-label="Onvlo Studio, home">
        <Logo />
      </Link>
      <SectionLink to="book" className="btn btn-solid">
        Book a call
      </SectionLink>
    </header>
  );
}
