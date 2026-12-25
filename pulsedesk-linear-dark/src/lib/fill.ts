import { firstName } from "@/lib/format";
import type { BusinessProfile, Lead, Prospect, VerticalConfig } from "@/lib/types";

/** The demo business, wearing the prospect's name when one has been entered. */
export function applyProspect(business: BusinessProfile, prospect: Prospect): BusinessProfile {
  return {
    ...business,
    name: prospect.business.trim() || business.name,
    city: prospect.city.trim() || business.city,
    ownerName: prospect.contact.trim() || business.ownerName,
  };
}

/** Values for every token documented in lib/types.ts. `slot` is the time of a visit, in words. */
export function tokensFor(
  vertical: VerticalConfig,
  prospect: Prospect,
  lead?: Lead,
  slot?: string,
): Record<string, string> {
  const business = applyProspect(vertical.business, prospect);
  const service = lead && vertical.services.find((s) => s.id === lead.serviceId);
  return {
    business: business.name,
    agent: business.agentName,
    owner: firstName(business.ownerName),
    city: business.city,
    phone: business.phone,
    prospect: firstName(prospect.contact.trim()) || "there",
    caller: prospect.callerName.trim() || "[your name]",
    callerCompany: prospect.callerCompany.trim() || "PulseDesk",
    ...(lead ? { first: firstName(lead.name) } : {}),
    ...(service ? { service: service.name.toLowerCase() } : {}),
    ...(slot ? { slot } : {}),
  };
}

/** Replaces {token}; an unknown token is left as written so a typo stays visible. */
export function fill(template: string, tokens: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => tokens[key] ?? match);
}
