import { PilotMark } from "@/components/ui/PilotMark";
import { cn } from "@/lib/cn";
import "./landing.css";

/**
 * Opens the contact card. A plain link with no `download`, because on an iPhone
 * that would save a file instead of showing the contact sheet.
 */
export function AddToContacts({ className }: { className?: string }) {
  return (
    <a href="/api/contact" className={cn("landing-contact", className)}>
      <PilotMark size={26} />
      Add to Contacts
    </a>
  );
}
