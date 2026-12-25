"use client";

import { useState } from "react";
import { inviteUrl, myCode, siteHost } from "@/lib/share/referral";
import { InviteCode } from "./InviteCode";
import { sendInvite, sendsLinks } from "./studio";

/** PLACEHOLDER: the reward isn't decided. Both sides get the same, which keeps it easy to explain. */
const REWARD = "a free month of Plus";

/** The visitor's own link, and what it will do for both of them. */
export function Referral() {
  const [code] = useState(myCode);
  const [sends] = useState(sendsLinks);
  const [done, setDone] = useState<boolean | null>(null);
  return (
    <section aria-labelledby="share-invite" className="share-referral">
      <div className="share-referral-words">
        <h3 id="share-invite" className="text-lede font-semibold">
          Good for both of you
        </h3>
        <p className="text-body text-ink-2">
          Everything you share from here carries your own link. The plan is {REWARD} for you and for each friend who joins the waitlist through it, once TextPilot
          opens. This is a demo, so nothing is being counted yet.
        </p>
        <div className="share-invite-link">
          <span className="share-invite-address">
            {siteHost()}/r/
            <wbr />
            <strong>{code}</strong>
          </span>
          <button type="button" onClick={async () => setDone(await sendInvite())}>
            {sends ? "Share" : "Copy"}
          </button>
        </div>
        <p role="status" className="share-invite-status">
          {done === true && (sends ? "On its way." : "Copied. Send it to someone who’s always running late.")}
          {done === false && "This browser won’t let a page copy. Select the link instead."}
        </p>
      </div>
      <figure className="share-qr">
        <InviteCode url={inviteUrl(code)} />
        <figcaption className="text-note text-ink-2">Or have them point a phone at this.</figcaption>
      </figure>
    </section>
  );
}
