import {
  Globe,
  type LucideIcon,
  MessageCircle,
  PhoneMissed,
  Search,
  ThumbsUp,
  UserRound,
} from "lucide-react";
import type { LeadSource } from "@/lib/types";
import { cn } from "@/lib/utils";

export const SOURCES: Record<LeadSource, { label: string; icon: LucideIcon }> = {
  missed_call: { label: "Missed call", icon: PhoneMissed },
  web_form: { label: "Web form", icon: Globe },
  google_ads: { label: "Google Ads", icon: Search },
  facebook: { label: "Facebook", icon: ThumbsUp },
  referral: { label: "Referral", icon: UserRound },
  chat: { label: "Web chat", icon: MessageCircle },
};

export function SourceLabel({ source, className }: { source: LeadSource; className?: string }) {
  const { label, icon: Icon } = SOURCES[source];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-ink-2",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
      {label}
    </span>
  );
}
