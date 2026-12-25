import type { RuleId } from "./types";

/**
 * Addresses that several screens link to. The screen behind each one reads the same parameter. A request opens over the
 * page a person is on, so its address is in `components/request/open-request.ts`.
 */
const at = (path: string, name: string, value: string): string => `${path}?${name}=${encodeURIComponent(value)}`;

/** The review queue with this request selected. */
export const reviewHref = (requestId: string): string => at("/queue", "request", requestId);
export const vendorHref = (vendorId: string): string => at("/vendors", "vendor", vendorId);
export const agentHref = (agentId: string): string => at("/agents", "agent", agentId);
/** The audit log, showing only events that mention this text: a request's id, a vendor's name. */
export const auditHref = (text: string): string => at("/audit", "q", text);
/** The policy page, at one rule. */
export const ruleHref = (ruleId: RuleId): string => `/policies#${ruleId}`;
