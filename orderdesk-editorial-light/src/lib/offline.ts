/** False only when the browser is sure. A connection that leads nowhere counts as one. */
const isOffline = (): boolean => typeof navigator !== "undefined" && navigator.onLine === false;

/** What to do about something that could not be fetched: the connection if that is it, else what the caller says. */
export const tryAgain = (otherwise: string): string =>
  isOffline() ? "No connection. Your work is still here; try again when you are back online." : otherwise;

/** The part of the browser's NetworkInformation this app looks at. Not every browser has it. */
interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}

/** Whether to fetch what nobody has asked for yet. */
export function hasRoomToFetch(): boolean {
  const { saveData, effectiveType = "4g" } = (navigator as Navigator & { connection?: Connection }).connection ?? {};
  return !isOffline() && !saveData && effectiveType === "4g";
}
