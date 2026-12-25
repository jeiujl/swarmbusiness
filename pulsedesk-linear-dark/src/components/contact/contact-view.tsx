"use client";

import { UserX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button, EmptyState, Page } from "@/components/ui";
import { ROUTES } from "@/lib/routes";
import { useLead, usePulse, verticalOfLead } from "@/lib/store";
import { ContactPage } from "./contact-page";

/**
 * A link to a contact also picks the industry they belong to. Picking another
 * industry from here leaves for that industry's contacts.
 */
function useIndustryOf(leadId: string): boolean {
  const router = useRouter();
  const owner = verticalOfLead(leadId);
  const isOnScreen = usePulse(({ verticalId }) => verticalId === owner);
  useEffect(() => {
    if (!owner) return;
    if (usePulse.getState().verticalId !== owner) usePulse.getState().setVertical(owner);
    return usePulse.subscribe((state, before) => {
      if (state.verticalId !== before.verticalId && state.verticalId !== owner) {
        router.replace(ROUTES.contacts);
      }
    });
  }, [owner, router]);
  return isOnScreen;
}

export function ContactView({ leadId }: { leadId: string }) {
  const lead = useLead(leadId);
  const isOnScreen = useIndustryOf(leadId);
  if (!lead) {
    return (
      <Page>
        <h1 className="sr-only">Contact not found</h1>
        <EmptyState
          icon={UserX}
          title="This contact is not here"
          body="People made by the simulator live only in the browser that made them, and starting over removes them. The link may also be mistyped."
          action={
            <Button asChild>
              <Link href={ROUTES.contacts}>All contacts</Link>
            </Button>
          }
          className="py-24"
        />
      </Page>
    );
  }
  /* Its industry is on the way: a frame of the wrong trade's words would be worse than nothing. */
  if (!isOnScreen) return null;
  return <ContactPage key={lead.id} lead={lead} />;
}
