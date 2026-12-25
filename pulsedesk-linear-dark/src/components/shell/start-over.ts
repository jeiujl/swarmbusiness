/** Goes above the buttons of every error page. */
export const RECOVERY_HELP =
  "Try it again. If it breaks a second time, reset the sample data. That clears every change made in this browser, including the name of the business.";

/**
 * Clears everything the app keeps in this browser and loads it afresh. Touches
 * nothing but storage, so it works when the store or the shell is what broke.
 */
export function startOver(): void {
  for (const storage of [localStorage, sessionStorage]) {
    for (const key of Object.keys(storage)) {
      if (key.startsWith("pulsedesk")) storage.removeItem(key);
    }
  }
  location.reload();
}
