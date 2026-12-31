import { BRANCHES } from "@/data/company";
import { CATEGORIES, TIERS } from "@/data/categories";
import type {
  AccountFlag,
  BranchId,
  CategoryId,
  Channel,
  PriceBasis,
  QuoteEventKind,
  QuoteStatus,
  RemarkTopic,
  Role,
  SubstituteGrade,
  Tier,
  Uom,
} from "@/lib/types";

/**
 * The closed lists in types.ts as values, for the database's check constraints
 * and the API's validation. Record<...> makes the compiler complain when a list
 * here and a type there stop agreeing.
 */

type List<T extends string> = [T, ...T[]];
const keys = <T extends string>(record: Record<T, true>) => Object.keys(record) as List<T>;

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as List<CategoryId>;
export const BRANCH_IDS = BRANCHES.map((b) => b.id) as List<BranchId>;
export const TIER_IDS = TIERS as List<Tier>;

export const UOMS = keys<Uom>({
  EA: true, FT: true, RL: true, BX: true, PK: true, CS: true, CYL: true, BG: true, PR: true, LB: true,
});
export const GRADES = keys<SubstituteGrade>({ direct: true, equivalent: true, upgrade: true });
export const ROLES = keys<Role>({ rep: true, manager: true });
export const CHANNELS = keys<Channel>({ email: true, pdf: true, text: true });
export const FLAG_KINDS = keys<AccountFlag["kind"]>({
  "credit-hold": true, "po-required": true, "ship-complete": true,
});
export const EVENT_KINDS = keys<QuoteEventKind>({
  approved: true, revised: true, sent: true, won: true, lost: true, released: true,
});
export const QUOTE_STATUSES = keys<QuoteStatus>({
  open: true, sent: true, won: true, lost: true, expired: true,
});
export const PRICE_BASES = keys<PriceBasis>({ requested: true, "last-paid": true, tier: true });
export const COMPLIANCE = ["epa-608", "hazmat-ground"] as const;
export const PACK_UNITS = ["FT", "EA"] as const;
export const ORIGINS = ["rfq", "paste", "file"] as const;
export const ATTACHMENT_KINDS = ["scan", "digital"] as const;
export const DELIVERY_METHODS = ["delivery", "will-call"] as const;
export const REMARK_TOPICS = keys<RemarkTopic>({
  tax: true, "bill-to": true, payment: true, "earlier-order": true, papers: true, delivery: true, price: true, reply: true, change: true, question: true, goods: true,
});
export const EXCEPTION_STATUSES = ["waiting", "approved", "declined"] as const;
export type ExceptionStatus = (typeof EXCEPTION_STATUSES)[number];
export const SUBSTITUTION_KINDS = ["stand-in", "cross-reference"] as const;

/** What an API key may do. Each one is asked for separately; admin does not include write. */
export const SCOPES = ["read", "write", "admin"] as const;
export type Scope = (typeof SCOPES)[number];

export const ORDER_STATUSES = ["open", "approved", "closed"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const DELIVERY_STATUSES = ["pending", "delivered", "failed"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const MESSAGE_STATUSES = ["sending", "sent", "unknown", "failed"] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];
