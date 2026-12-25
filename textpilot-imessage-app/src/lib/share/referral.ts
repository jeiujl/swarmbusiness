import { makeCode, readCode } from "./code";

/*
 * Who sent whom. Each visitor gets a code of their own, kept in this browser and
 * never tied to anything about them. Browser only.
 */

const MINE = "tp-code";
const FROM = "tp-from";

/** Kept in memory as well, for browsers that refuse storage. */
let mine: string | null = null;
let from: string | null = null;

function read(store: () => Storage, name: string): string | null {
  try {
    return readCode(store().getItem(name));
  } catch {
    return null;
  }
}

function write(store: () => Storage, name: string, code: string) {
  try {
    store().setItem(name, code);
  } catch {
    // Private windows can refuse. The copy in memory lasts until the page closes.
  }
}

/** This visitor's own code, made the first time it's asked for. */
export function myCode(): string {
  mine = read(() => localStorage, MINE) ?? mine;
  if (!mine) {
    mine = makeCode(crypto.getRandomValues(new Uint8Array(8)));
    write(() => localStorage, MINE, mine);
  }
  return mine;
}

/** Remembers who sent this visitor, for the rest of the session. Their own code doesn't count. */
export function cameFrom(code: string | null) {
  if (!code || code === myCode()) return;
  from = code;
  write(() => sessionStorage, FROM, code);
}

/** The code this visitor arrived with, in this address or earlier in the session. Never their own. */
export function arrivedFrom(): string | null {
  cameFrom(readCode(new URLSearchParams(location.search).get("ref")));
  from = read(() => sessionStorage, FROM) ?? from;
  return from === myCode() ? null : from;
}

/** Where the site lives, for links that leave it. */
export const siteOrigin = () => (process.env.NEXT_PUBLIC_SITE_URL ?? location.origin).replace(/\/+$/, "");

/** The same without the parts nobody types. */
export const siteHost = () => siteOrigin().replace(/^https?:\/\/(www\.)?/, "");

export const inviteUrl = (code: string) => `${siteOrigin()}/r/${code}`;
