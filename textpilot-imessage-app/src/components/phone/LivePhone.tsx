"use client";

// STUB: a plain working thread so the rest of the page has something to talk to.
import { useEffect } from "react";
import { Bubble } from "@/components/ui/Bubble";
import { sim, useSim } from "@/lib/sim/store";
import { PhoneFrame } from "./PhoneFrame";
import { MessageCard } from "./cards/MessageCard";

export function LivePhone({ className }: { className?: string }) {
  const { messages, now, offers } = useSim((s) => s.world);
  const typing = useSim((s) => s.typing);
  const draft = useSim((s) => s.draft);

  useEffect(() => {
    const flags = new URLSearchParams(location.search);
    sim().boot({ pace: flags.has("pace") ? Number(flags.get("pace")) : undefined });
    sim().setPhoneInView(true);
  }, []);

  return (
    <PhoneFrame className={className}>
      <div data-testid="phone" className="flex h-full flex-col bg-ios-bg p-4 pt-16">
        <div role="log" aria-label="Messages with TextPilot" className="flex flex-1 flex-col gap-1.5 overflow-y-auto">
          {messages.map((m) => (
            <div key={m.id} data-message-id={m.id} data-from={m.from} data-kind={m.kind} className={m.from === "me" ? "self-end" : "self-start"}>
              {m.kind === "text" && <Bubble side={m.from === "me" ? "right" : "left"} tone={m.from === "me" ? "blue" : "gray"}>{m.text}</Bubble>}
              {m.kind === "card" && <MessageCard card={m.card} now={now} />}
              {m.kind === "photo" && <Bubble tone="gray" side="left">{m.alt}</Bubble>}
              {m.kind === "marker" && <span className="text-note text-ink-2">{m.text}</span>}
            </div>
          ))}
          {typing && <span data-testid="typing" className="text-note text-ink-2">typing</span>}
        </div>
        <div data-testid="offers" className="flex flex-wrap gap-2 py-2">
          {offers.map((o) => (
            <Bubble as="button" tone="tint" key={o} onClick={() => sim().send(o)}>{o}</Bubble>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); sim().send(draft); }}>
          <input aria-label="Text TextPilot" value={draft} onChange={(e) => sim().setDraft(e.target.value)} className="min-w-0 flex-1 rounded-full border border-line bg-transparent px-4 py-2" />
          <button aria-label="Send" className="rounded-full bg-action px-4 text-white">Send</button>
        </form>
      </div>
    </PhoneFrame>
  );
}
