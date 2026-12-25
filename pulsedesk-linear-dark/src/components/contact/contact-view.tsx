"use client";

import { MessageThread } from "@/components/messages";
import { Page, PageHeader } from "@/components/ui";
import { useLead, useLeadEvents } from "@/lib/store";

/** STUB */
export function ContactView({ leadId }: { leadId: string }) {
  const lead = useLead(leadId);
  const events = useLeadEvents(leadId);
  if (!lead) return <Page>Not found</Page>;
  return (
    <Page>
      <PageHeader title={lead.name} />
      <MessageThread lead={lead} events={events} />
    </Page>
  );
}
