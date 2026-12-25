"use client";

import { type RefObject, useLayoutEffect } from "react";

/** Close enough to the end to count as reading the latest message. */
const NEAR_PX = 48;

/**
 * Keeps a scrolling conversation at its newest message, the way every phone does,
 * until the reader scrolls up. The scroll box needs one child holding the content.
 */
export function useStickToBottom(box: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const node = box.current;
    const content = node?.firstElementChild;
    if (!node || !content) return;
    let following = true;
    const follow = () => {
      if (following) node.scrollTo({ top: node.scrollHeight });
    };
    const noteScroll = () => {
      following = node.scrollHeight - node.scrollTop - node.clientHeight < NEAR_PX;
    };
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(content);
    observer.observe(node);
    node.addEventListener("scroll", noteScroll, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", noteScroll);
    };
  }, [box]);
}
