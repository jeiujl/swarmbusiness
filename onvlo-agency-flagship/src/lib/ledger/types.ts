import type { DeskId } from "@/config/rate-card";

/**
 * A job as the ledger keeps it. The approval queue, the monthly statement, the exports, the
 * API and the database all use these shapes.
 */
export interface Job {
  /** "DOC-1042". Stable: links, exports and the database rely on it. */
  id: string;
  desk: DeskId;
  status: JobStatus;
  /** ISO 8601 with its own offset, so the day is always the client's day. */
  receivedAt: string;
  /** When it was accepted or sent back. Null while it is open. */
  closedAt: string | null;
  channel: Channel;
  company: string | null;
  person: string | null;
  /** What came in: "Quote request, 14 lines". */
  job: string;
  /** What went out. Null while it is open. */
  outcome: string | null;
  /** What the order, invoice or project is worth in dollars, where that is known. */
  value: number | null;
  /** Why a person had to look. Empty when nothing was doubtful. */
  flags: readonly FlagCode[];
  /** Human review so far, in seconds. */
  reviewSeconds: number;
  /** First name of the reviewer. Null when nobody has needed to open it. */
  reviewer: string | null;
  /** From the rate card. Only billed once the job is accepted. */
  price: number;
}

export const jobStatuses = ["waiting", "ready", "accepted", "sent-back"] as const;
export type JobStatus = (typeof jobStatuses)[number];

export const statusLabels: Record<JobStatus, string> = {
  waiting: "Needs a person",
  ready: "Ready to approve",
  accepted: "Accepted",
  "sent-back": "Sent back",
};

export const channels = ["email", "web-form", "phone", "text", "upload", "public-record"] as const;
export type Channel = (typeof channels)[number];

export const channelLabels: Record<Channel, string> = {
  email: "Email",
  "web-form": "Web form",
  phone: "Phone",
  text: "Text message",
  upload: "Upload",
  "public-record": "Public record",
};

/** Every reason the system stops and asks. Each one is something a person can settle. */
export const flagLabels = {
  "product-unclear": "Product unclear",
  "size-unclear": "Size unclear",
  "quantity-unclear": "Quantity unclear",
  "not-stocked": "Not stocked",
  "price-above-list": "Price above the list",
  "does-not-add-up": "Does not add up",
  duplicate: "Duplicate",
  "no-order-number": "No order number",
  "wrong-recipient": "Sent to the wrong company",
  unreadable: "Cannot be read",
  "budget-missing": "No budget given",
  "address-missing": "No address given",
  "contact-missing": "No way to reply",
  "out-of-area": "Outside the service area",
  emergency: "Emergency",
  "not-a-customer": "Not a customer",
  "document-missing": "Document missing",
  "document-expired": "Document expired",
  "name-mismatch": "Names do not match",
  "contact-unsure": "Contact not certain",
  "record-changed": "Record changed since",
  "already-a-client": "Already a client",
  "do-not-contact": "Asked not to be contacted",
} as const;
export type FlagCode = keyof typeof flagLabels;
export const flagCodes = Object.keys(flagLabels) as FlagCode[];

/** What the client pays for a job. Nothing until it is accepted. */
export function billedAmount(job: Pick<Job, "status" | "price">): number {
  return job.status === "accepted" ? job.price : 0;
}

/** An open job, with what a reviewer needs to finish it. */
export type QueueItem = Job & { payload: JobPayload };

export type JobPayload = LeadPayload | DocumentPayload | ClientFilePayload | IntroductionPayload;

/** The message as it arrived. The lead desk's engine reads it. */
export interface LeadPayload {
  kind: "lead";
  text: string;
}

/** The document as it arrived. The document desk's engine reads it. */
export interface DocumentPayload {
  kind: "document";
  text: string;
}

export interface ClientFileItem {
  /** "Certificate of insurance" */
  name: string;
  state: "received" | "missing" | "doubtful";
  /** The file as the client named it: "scan0007.pdf". */
  file: string | null;
  /** What is wrong or odd about it, in plain words. */
  note: string | null;
  flag: FlagCode | null;
}

/** A new client and the documents they owe. */
export interface ClientFilePayload {
  kind: "client-file";
  items: readonly ClientFileItem[];
  /** The message asking the client for what is still missing. */
  draft: string;
}

export interface ContactMatch {
  company: string;
  person: string | null;
  role: string | null;
  /** 0 to 1. */
  confidence: number;
  reason: string;
}

/** A public record worth an introduction. */
export interface IntroductionPayload {
  kind: "introduction";
  record: {
    source: string;
    reference: string;
    address: string;
    description: string;
    value: number;
    filedOn: string;
  };
  /** Best first. More than one when the system is not certain. */
  matches: readonly ContactMatch[];
  draft: string;
}
