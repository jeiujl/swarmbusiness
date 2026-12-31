/**
 * Everything the app keeps in a browser starts with this. For the pages that
 * show when something broke: they read nothing and trust nothing that is saved.
 */
const OURS = "orderdesk";

export function forgetEverything() {
  for (const kind of ["localStorage", "sessionStorage"] as const) {
    try {
      const store = window[kind];
      for (const key of Object.keys(store)) if (key.startsWith(OURS)) store.removeItem(key);
    } catch {
      // Blocked, so nothing is kept there.
    }
  }
}
