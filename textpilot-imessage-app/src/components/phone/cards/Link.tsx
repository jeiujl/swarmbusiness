"use client";

import type { MouseEvent } from "react";
import { sim } from "@/lib/sim/store";
import type { LinkCard } from "@/lib/sim/types";
import { prefersCalm } from "../spring";
import { LinkArt } from "./LinkArt";

/**
 * A section of this page can only be seen once the thread is out of the way. If
 * the page we're on doesn't have it, the link goes to the one that does.
 */
function follow(e: MouseEvent<HTMLAnchorElement>, href: string) {
  const target = href.startsWith("#") && document.getElementById(href.slice(1));
  if (!target || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  sim().setImmersive(false);
  sim().setDock(false);
  // Closing full-screen Messages gives the page its scroll back a frame later.
  requestAnimationFrame(() => {
    target.scrollIntoView({ behavior: prefersCalm() ? "auto" : "smooth", block: "start" });
    history.replaceState(history.state, "", href);
  });
}

export function Link({ card: c }: { card: LinkCard }) {
  const file = c.href.startsWith("/api/");
  return (
    <a className="phone-link" href={c.href.startsWith("#") ? `/${c.href}` : c.href} download={file || undefined} onClick={(e) => follow(e, c.href)}>
      <LinkArt art={c.art} />
      <span className="phone-link-words">
        <b>{c.title}</b>
        <span>{c.description}</span>
      </span>
      {c.art === "contact" && <span className="phone-link-do">Add to Contacts</span>}
    </a>
  );
}
