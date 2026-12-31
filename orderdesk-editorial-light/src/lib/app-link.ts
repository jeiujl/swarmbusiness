/**
 * Addresses of this app that leave it, in a file or on the clipboard. An address
 * of this computer opens nothing on anybody else's.
 */

/** This computer, or a network nobody outside can reach. */
export function isLocal(address: string): boolean {
  const host = new URL(address).hostname.replace(/^\[|\]$/g, "");
  return (
    /(^|\.)(localhost|local|internal)$/.test(host) ||
    /^(0|10|127)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\./.test(host) ||
    // The same in the longer kind of address, which always has a colon in it.
    /^(::1?$|f[cd][\da-f]{2}:|fe[89ab][\da-f]:)/.test(host)
  );
}

/** Where others reach the app: here, or else where the setting says. Null when neither is an address they can open. */
export function publicOrigin(here: string, configured: string | undefined): string | null {
  if (!isLocal(here)) return here;
  const set = configured?.trim();
  if (!set || !/^https?:\/\//.test(set) || !URL.canParse(set) || isLocal(set)) return null;
  return new URL(set).origin;
}

export interface AppLink {
  href: string;
  /** Somebody on another computer can open it. */
  opensElsewhere: boolean;
}

export function appLink(path: string): AppLink {
  const here = window.location.origin;
  const origin = publicOrigin(here, process.env.NEXT_PUBLIC_APP_URL);
  return { href: (origin ?? here) + path, opensElsewhere: origin !== null };
}

/** What to say once a link is on the clipboard. */
export const linkCopied = ({ opensElsewhere }: AppLink, opens: string) =>
  opensElsewhere
    ? { title: "Link copied", body: opens }
    : ({ tone: "check", title: "Link copied, for this computer only", body: "It does not open on anybody else's." } as const);
