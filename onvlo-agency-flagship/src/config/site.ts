/**
 * Brand, contact and booking details in one place.
 * Contact details are the public ones from onvlo.com.
 */
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const site = {
  name: "Onvlo Studio",
  company: "Onvlo",
  companyUrl: "https://onvlo.com",
  /** For metadata, on the server. In the browser use window.location.origin. */
  url: resolveSiteUrl(),
  title: "Onvlo Studio: we sell the work, not the tool",
  description:
    "Onvlo Studio takes over one slow process in your business and charges a fixed price for each finished job. Retainers run from $5,000 to $25,000 a month.",
  email: "jerry@onvlo.com",
  cities: "Toronto and Irvine",
  booking: {
    username: process.env.NEXT_PUBLIC_CAL_USERNAME ?? "zhenyu-jerry-liu-2fi116",
    eventSlug: process.env.NEXT_PUBLIC_CAL_EVENT_SLUG ?? "discovery-call",
    minutes: 30,
  },
} as const;

/** Section anchors. Links, the nav and DEMO.md all rely on these ids staying put. */
export const anchors = {
  leadDesk: "lead-desk",
  documentDesk: "document-desk",
  work: "work",
  rates: "rates",
  hurt: "hurt",
  calculator: "calculator",
  book: "book",
  questions: "questions",
} as const;

/** The header, in order. Each entry is a section of the home page. */
export const nav: ReadonlyArray<{ label: string; to: keyof typeof anchors }> = [
  { label: "Try it", to: "leadDesk" },
  { label: "Work", to: "work" },
  { label: "Rates", to: "rates" },
  { label: "Your numbers", to: "calculator" },
];

/** The pages behind the pitch: the reviewer's side of the work, and the client's. */
export const pages = {
  desk: { href: "/desk", label: "Review desk" },
  statement: { href: "/statement", label: "Sample statement" },
} as const;

export const bookingPageUrl = `https://cal.com/${site.booking.username}/${site.booking.eventSlug}`;
