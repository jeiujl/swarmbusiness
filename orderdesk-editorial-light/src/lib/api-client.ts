"use client";

import type { Quote } from "@/lib/types";

/**
 * STUB. The browser's side of the OrderDesk API; the API agent replaces it.
 *
 * Everything on the desk works without a server. These calls add what only a
 * server can do, and they need a key that someone pasted into Connections for
 * this browser. Without one, off() says what to do instead.
 */

export type ServerFeature =
  /** Send the quote from the company's own address. */
  | "email"
  /** Read text out of a photo or a scan. */
  | "transcribe"
  /** Hand approved quotes straight to the ERP. */
  | "erp";

export interface ApiStatus {
  /** A key is saved in this browser and the server accepted it. */
  connected: boolean;
  features: Record<ServerFeature, boolean>;
}

const OFF: ApiStatus = {
  connected: false,
  features: { email: false, transcribe: false, erp: false },
};

/** What the server can do for this browser right now. */
export const useApiStatus = (): ApiStatus => OFF;

export class ApiError extends Error {}

const off = (): never => {
  throw new ApiError("This needs a connected server. Set it up in Connections.");
};

export const sendQuote = async (
  _quote: Quote,
  _message: { to: string[]; subject: string; text: string },
): Promise<void> => off();

export const transcribe = async (_file: File): Promise<string> => off();

export const releaseToErp = async (_quotes: Quote[]): Promise<void> => off();
