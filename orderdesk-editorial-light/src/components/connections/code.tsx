"use client";

import clsx from "clsx";
import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { announce, Button, IconButton, toast, type ButtonProps } from "@/components/ui";
import { copyText } from "@/lib/download";

/** Says for a moment that something was copied, where it was clicked. */
export function useCopy(): [copied: boolean, copy: (text: string, what?: string) => Promise<void>] {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async (text: string, what = "Copied") => {
    window.clearTimeout(timer.current);
    if (!(await copyText(text))) {
      toast({
        title: "The browser did not allow copying",
        body: "Select the text and copy it yourself.",
        tone: "check",
      });
      return;
    }
    announce(what);
    setCopied(true);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  };
  return [copied, copy];
}

/** A button with words that copies something. Both of its labels lie on one spot, so it keeps its width. */
export function CopyButton({
  text,
  children,
  ...props
}: Omit<ButtonProps, "onClick" | "icon"> & { text: () => string }) {
  const [copied, copy] = useCopy();
  const Icon = copied ? Check : Copy;
  return (
    <Button icon={<Icon aria-hidden="true" className="size-3.5" />} onClick={() => void copy(text())} {...props}>
      <span className="grid justify-items-center *:col-start-1 *:row-start-1">
        <span className={copied ? "invisible" : undefined}>{children}</span>
        <span className={copied ? undefined : "invisible"}>Copied</span>
      </span>
    </Button>
  );
}

/** Commands and settings to copy, in the only fixed-width type on these screens. */
export function Code({
  text,
  label,
  wrap = true,
  className,
  children = text,
}: {
  /** What is copied. */
  text: string;
  /** "Copy the command" */
  label: string;
  /** Long programs scroll sideways instead, so their lines stay whole. */
  wrap?: boolean;
  className?: string;
  /** When what is shown says more than what is copied. */
  children?: ReactNode;
}) {
  const [copied, copy] = useCopy();
  const Icon = copied ? Check : Copy;
  return (
    <div className={clsx("relative rounded-control border border-line bg-desk", className)}>
      <pre
        tabIndex={wrap ? undefined : 0}
        className={clsx(
          "py-2 pl-3 font-mono text-small leading-5",
          // The button has a place of its own. Nothing ever scrolls under it.
          wrap ? "pr-11 break-words whitespace-pre-wrap touch:pr-13" : "mr-9 overflow-x-auto rounded-control touch:mr-11",
        )}
      >
        <code>{children}</code>
      </pre>
      <IconButton
        size="sm"
        label={copied ? "Copied" : label}
        icon={<Icon aria-hidden="true" className="size-3.5" />}
        onClick={() => void copy(text)}
        className="absolute top-1 right-1 touch:top-0 touch:right-0"
      />
    </div>
  );
}

/** A name out of the code, in the middle of a sentence. */
export const Mono = ({ children }: { children: ReactNode }) => (
  <code className="font-mono text-[0.92em] break-words">{children}</code>
);
