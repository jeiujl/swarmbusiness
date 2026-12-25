import { readUrlParam, setUrlParams, useUrlParam } from "@/lib/url-state";

const PARAM = "request";

/** The request named in the address, if any. */
export const useOpenRequestId = (): string | null => useUrlParam(PARAM);

/** For links, so that a request can also be opened in a new tab. It opens over whatever page the link is on. */
export const requestHref = (requestId: string): string => `?${PARAM}=${encodeURIComponent(requestId)}`;

/**
 * Opens a request over the current page. Following a similar purchase from there opens it in the same place, and Back
 * returns to the one before.
 */
export function openRequest(requestId: string): void {
  const current = readUrlParam(PARAM);
  if (current === requestId) return;
  // How many requests were opened on top of each other here. Unknown when the address named one from the start.
  const depth = current === null ? 0 : depthHere();
  setUrlParams({ [PARAM]: requestId }, { how: "push", state: depth === null ? {} : { requestDepth: depth + 1 } });
}

/** Closes it however many were opened, and leaves no trail of them for the Back button. */
export function closeRequest(): void {
  const depth = depthHere();
  if (depth === null) setUrlParams({ [PARAM]: null }, { how: "replace" });
  else window.history.go(-depth);
}

function depthHere(): number | null {
  const depth: unknown = window.history.state?.requestDepth;
  return typeof depth === "number" && depth > 0 ? depth : null;
}
