// STUB
/** The visitor's own referral code. Browser only. */
export function myCode(): string {
  return "demo";
}

/** The code of whoever sent this visitor here, if anyone did. Browser only. */
export function arrivedFrom(): string | null {
  return new URLSearchParams(location.search).get("ref");
}
