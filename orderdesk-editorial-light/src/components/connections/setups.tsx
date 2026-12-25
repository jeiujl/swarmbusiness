import type { ReactNode } from "react";
import { Mono } from "@/components/connections/code";
import { API } from "@/components/connections/request";
import { linkClass, Outside } from "@/components/connections/section";
import type { ConnectionId } from "@/server/env";

/** What each connection adds, and how to set it up. The order is the one to do them in. */

export interface Place {
  /** Where this server answers: "https://orderdesk.yoursupply.example" */
  origin: string;
  /** The organization behind the saved key, on a server with a database. */
  organizationId: string | null;
  /** Mail to these already becomes requests. */
  inboundAddresses: string[];
}

export interface Step {
  say: ReactNode;
  /** A command, or something to paste elsewhere. */
  code?: { text: string; label: string };
  /** Settings of the server: "NAME=an example of a value" */
  settings?: string[];
  more?: ReactNode;
}

export interface Setup {
  id: ConnectionId;
  name: string;
  gives: string;
  until: string;
  steps: (place: Place) => Step[];
  /** Good to know once it is there. */
  note?: ReactNode;
  /** The call that shows whether it works. */
  proof: { callId: string; label: string };
}

const command = (text: string) => ({ text, label: "Copy the command" });

const onThisMachine = (origin: string) => /\/\/(localhost|127\.|\[::1\])/.test(origin);

export const SETUPS: Setup[] = [
  {
    id: "database",
    name: "Database",
    gives: "Requests, orders, quotes, items and accounts are kept in one place that your other systems can read and write.",
    until: "Until then, the API runs on a sandbox that is emptied when the server restarts.",
    steps: () => [
      {
        say: "Create an empty Postgres database, version 16 or newer, and give the server its address.",
        settings: ["DATABASE_URL=postgres://user:password@host:5432/orderdesk"],
      },
      {
        say: "Create the tables. Do this again before each new version goes live.",
        code: command("npm run db:migrate"),
      },
      {
        say: "Add your company. With nothing after db:seed, you get the demo catalog and accounts instead.",
        code: command('npm run db:seed -- --empty "Your Supply Co" --email quotes@yoursupply.example'),
      },
      {
        say: "Make a key for this browser, and restart the server.",
        code: command('npm run api:key -- --name "Front counter" --scopes read,write'),
      },
    ],
    note: (
      <>
        These screens go on working with the data in this browser. A quote is stored here once you email it or send it
        to the ERP from them. To keep the sandbox between restarts, without a database, set{" "}
        <Mono>ORDERDESK_SANDBOX_DIR</Mono> to a folder.
      </>
    ),
    proof: { callId: "getStatus", label: "Ask the server for its status" },
  },
  {
    id: "inbound-email",
    name: "Email in",
    gives: "Requests sent to your quotes address are read, matched and priced as they arrive, attachments included.",
    until: "Until then, paste a message or drop its file on the Workbench.",
    steps: ({ origin, organizationId, inboundAddresses }) => [
      {
        say: (
          <>
            Add a domain for receiving at Resend, and make the DNS records it lists.{" "}
            <Outside href="https://resend.com/domains">Open domains</Outside>
          </>
        ),
      },
      {
        say: (
          <>
            Add a webhook for <Mono>email.received</Mono> that points to this address.{" "}
            <Outside href="https://resend.com/webhooks">Open webhooks</Outside>
          </>
        ),
        code: { text: `${origin}${API}/inbound/email`, label: "Copy the address" },
        more: onThisMachine(origin)
          ? "This is your own machine. The webhook needs an address that the internet can reach."
          : undefined,
      },
      {
        say: "Give the server an API key with full access, and the signing secret of the webhook.",
        settings: ["RESEND_API_KEY=re_...", "RESEND_WEBHOOK_SECRET=whsec_..."],
      },
      {
        say: "Restart the server, and say which address is yours.",
        code: command(
          `npm run db:seed -- --organization ${organizationId ?? "org_..."} --inbound rfq@yoursupply.example`,
        ),
        more:
          organizationId && inboundAddresses.length > 0
            ? `Mail to ${inboundAddresses.join(" and ")} becomes requests already.`
            : undefined,
      },
    ],
    note: "Requests that arrive by email wait in the API, for your own programs to pick up. They do not show in the inbox of this browser.",
    proof: { callId: "listDocuments", label: "List the requests that came in" },
  },
  {
    id: "outbound-email",
    name: "Email out",
    gives: "Quotes go out from your own address, with the PDF attached.",
    until: "Until then, save the email as a draft and send it from your own mail program.",
    steps: () => [
      {
        say: (
          <>
            Verify the domain your quotes come from at Resend.{" "}
            <Outside href="https://resend.com/domains">Open domains</Outside>
          </>
        ),
      },
      {
        say: (
          <>
            Give the server an API key and the address to send from. Answers go to the address on your letterhead.{" "}
            <Outside href="https://resend.com/api-keys">Open API keys</Outside>
          </>
        ),
        settings: ["RESEND_API_KEY=re_...", "QUOTE_FROM_EMAIL=quotes@yoursupply.example"],
      },
      { say: "Restart the server, and email a quote to yourself first." },
    ],
    proof: { callId: "sendQuote", label: "Email a quote" },
  },
  {
    id: "erp",
    name: "ERP",
    gives: "Released quotes go straight to your ERP, signed, and are sent again when it does not answer.",
    until: "Until then, save an import file for Prophet 21, Eclipse, SX.e or NetSuite, or a plain CSV.",
    steps: ({ origin }) => [
      { say: "Make a secret that both sides will know.", code: command("openssl rand -hex 32") },
      {
        say: "Give the server the secret, and the address to send quotes to. It gets each quote as JSON in a POST, and can answer with an order number of its own.",
        settings: ["ERP_WEBHOOK_URL=https://erp.yoursupply.example/orderdesk", "ERP_WEBHOOK_SECRET=..."],
      },
      {
        say: (
          <>
            On the other side, check the signature before you trust an order.{" "}
            <a href="#signatures" className={linkClass}>
              See how
            </a>
          </>
        ),
      },
      {
        say: "Restart the server, and have a scheduler make this call every five minutes. It sends again what the ERP missed.",
        settings: ["CRON_SECRET=..."],
        code: command(`curl -X POST ${origin}${API}/cron/deliver -H "Authorization: Bearer $CRON_SECRET"`),
      },
    ],
    proof: { callId: "releaseQuote", label: "Release a quote" },
  },
  {
    id: "transcription",
    name: "Photos and scans",
    gives: "The words in a photo or a scanned fax are read out of the picture. Matching and pricing work as before.",
    until: "Until then, type those lists over. Emails, spreadsheets and most PDFs are read without it.",
    steps: () => [
      {
        say: (
          <>
            Give the server the key of the transcription service, and the model that should read the pictures.{" "}
            <Mono>.env.example</Mono> says what to look for.
          </>
        ),
        settings: ["ANTHROPIC_API_KEY=...", "ORDERDESK_TRANSCRIBE_MODEL=..."],
      },
      { say: "Restart the server. The Workbench then offers to read a photo that is dropped on it." },
    ],
    proof: { callId: "transcribe", label: "Read a photo" },
  },
];
