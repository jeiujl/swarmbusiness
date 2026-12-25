"use client";

import { useEffect, useRef, useState } from "react";
import { copyText } from "@/lib/clipboard";
import { downloadFile } from "@/lib/download";
import { Button, SwapLabel, type ButtonLook, type ButtonSize } from "./button";
import { announce, toast } from "./live";

interface ActionProps {
  look?: ButtonLook;
  size?: ButtonSize;
  className?: string;
}

/** True for a couple of seconds after `show()`, long enough to read "Copied". */
function useMoment(): [boolean, () => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function show() {
    setOn(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), 2000);
  }
  return [on, show];
}

/**
 * Copies text and says so on the button. Pass a function when working out the
 * text is slow, so it only happens on the click.
 */
export function CopyButton({
  text,
  label = "Copy",
  onCopied,
  ...button
}: ActionProps & {
  text: string | (() => string);
  /** What it copies: "Copy bio". */
  label?: string;
  /** Replaces the spoken "Copied", for when there is more to say. */
  onCopied?: () => void;
}) {
  const [copied, showCopied] = useMoment();

  async function copy() {
    if (!(await copyText(typeof text === "string" ? text : text()))) {
      toast("This browser wouldn't copy it. Select the text and copy it with your keyboard.");
      return;
    }
    showCopied();
    if (onCopied) onCopied();
    else announce("Copied");
  }

  return (
    <Button {...button} onClick={copy}>
      <SwapLabel label={label} other="Copied" swapped={copied} />
    </Button>
  );
}

/** Saves text as a file on this device. */
export function DownloadButton({
  filename,
  content,
  type,
  label = "Download",
  ...button
}: ActionProps & {
  filename: string;
  content: string | (() => string);
  /** File type. Markdown unless you say otherwise. */
  type?: string;
  label?: string;
}) {
  const [saved, showSaved] = useMoment();

  function download() {
    downloadFile(filename, typeof content === "string" ? content : content(), type);
    showSaved();
    announce(`Downloaded ${filename}`);
  }

  return (
    <Button {...button} onClick={download}>
      <SwapLabel label={label} other="Downloaded" swapped={saved} />
    </Button>
  );
}
