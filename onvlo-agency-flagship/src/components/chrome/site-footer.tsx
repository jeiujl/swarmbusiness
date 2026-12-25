import { site } from "@/config/site";

/** Placeholder. Owned by the chrome build. */
export function SiteFooter() {
  return <footer className="page pb-24 text-sm text-ink-3">{site.name}</footer>;
}
