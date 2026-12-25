import type { Metadata } from "next";
import { Footer } from "@/components/landing/Footer";
import { Nav } from "@/components/landing/Nav";
import { WRAP } from "@/components/landing/wrap";
import { SITE } from "@/content/site";
import { cn } from "@/lib/cn";
import "@/components/landing/landing.css";
import "./privacy.css";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What this site keeps, where it keeps it, and how to get rid of it.",
  alternates: { canonical: "/privacy" },
};

/** Every name this site writes in a browser. Search the code for `Storage` when something is added. */
const KEPT = [
  { name: "tp-thread", what: "What you’ve texted, so a reload doesn’t lose it", until: "you close the tab" },
  { name: "tp-from", what: "The invite code you arrived with, if there was one", until: "you close the tab" },
  { name: "tp-code", what: "Your own invite code", until: "you clear this site’s data" },
  { name: "tp-theme", what: "Light or dark", until: "you clear this site’s data" },
  { name: "tp-tray", what: "That you put the companion beside the phone away", until: "you take it out again" },
];

/*
 * PLACEHOLDER: a plain account of what the code does today, not a reviewed
 * policy. It needs a lawyer, a real contact address and retention periods
 * before launch.
 */
export default function Privacy() {
  return (
    <>
      <Nav skip={{ href: "#text", label: "Skip to the text" }} />
      <main id="text" tabIndex={-1} className={cn(WRAP, "landing-privacy outline-none")}>
        <h1 className="font-display text-title">What we keep, and where.</h1>
        <p className="text-lede text-ink-2">Your thread stays in your browser. Your email is only kept if you join the waitlist. Nobody is tracking you.</p>
        <p className="landing-draft">
          <strong>This is a draft.</strong> It describes what the site does today. A lawyer still has to review it before launch.
        </p>

        <h2>Your thread</h2>
        <p>
          The conversation runs in your browser, and so do the replies. It’s kept in this tab, along with anything TextPilot remembers for you, and it’s gone
          when you close the tab. Anything that looks like a card number or a password is hidden before it’s kept.
        </p>
        <p>
          Now and then you’ll text something the built-in replies don’t cover. Then your text goes to this site’s own server, with the last few messages and
          what the companion shows: memories, nudges, calendar and tasks. If the owner of this site has connected an AI model, the server passes them to the
          company that runs it, to write a reply. If not, they stop there. We don’t save them either way.
        </p>

        <h2>The waitlist</h2>
        <p>
          If you join, we keep your email address and the time. We also keep which form you used, the plan you picked and the invite code you arrived with,
          when there is one. That goes into a file on our server or a list service we’ve connected, and we use it to tell you when there’s a place for you. If
          no list is connected, nothing is kept, and the form tells you so.
        </p>
        <p>To stop abuse, we count sign-up tries by network address. The count is held in memory for about ten minutes and never written down.</p>

        <h2>Sharing</h2>
        <p>
          Pictures and videos are made on your device. A link carries the conversation inside the link itself, so anyone who has the link can read it. Opening
          one sends it to our server, which draws the page and doesn’t save it. Your invite code is random and says nothing about you.
        </p>

        <h2>In your browser</h2>
        <div className="landing-kept">
          <table>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">What it holds</th>
                <th scope="col">Gone when</th>
              </tr>
            </thead>
            <tbody>
              {KEPT.map(({ name, what, until }) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{what}</td>
                  <td>{until}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>There are no cookies, no ads, no analytics and no trackers.</p>

        <h2>Getting rid of it</h2>
        <p>
          Text “forget everything” and what TextPilot remembers is wiped. Close the tab and what you typed is gone too. To come off the waitlist, write to{" "}
          <a href={`mailto:${SITE.email}`} className="landing-link">
            {SITE.email}
          </a>
          . That address is a stand-in until launch, so for now it won’t arrive.
        </p>
      </main>
      <Footer />
    </>
  );
}
