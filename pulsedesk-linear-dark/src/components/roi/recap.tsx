"use client";

import { Copy } from "lucide-react";
import { useRef } from "react";
import { MessageBubble } from "@/components/messages";
import { Button, Card, CardHeader, toast } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Puts the whole text under the cursor, for browsers that will not let a page copy by itself. */
function select(node: HTMLElement | null): void {
  if (!node) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** The text the caller sends after the call, ready to paste. */
export function Recap({ text, className }: { text: string; className?: string }) {
  const body = useRef<HTMLSpanElement>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Recap copied", description: "Paste it into a text or an email." });
    } catch {
      select(body.current);
      toast({
        title: "Your browser blocked the copy",
        description: "The recap is selected. Press Cmd or Ctrl and C to copy it.",
      });
    }
  };

  return (
    <Card asChild>
      <section aria-labelledby="roi-recap" className={cn("flex min-w-0 flex-col", className)}>
        <CardHeader title={<span id="roi-recap">Recap to send</span>} />
        <div className="flex flex-1 flex-col px-4 pb-4">
          <MessageBubble author="human">
            <span ref={body}>{text}</span>
          </MessageBubble>
          <Button variant="primary" icon={Copy} onClick={copy} className="mt-4 self-end">
            Copy recap
          </Button>
        </div>
      </section>
    </Card>
  );
}
