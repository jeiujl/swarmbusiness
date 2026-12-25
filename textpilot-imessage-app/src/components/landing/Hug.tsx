"use client";

import { useRef, type ComponentPropsWithoutRef } from "react";
import { useHug } from "./useHug";

/** For bubbles in server components. See `useHug`. */
export function Hug(props: ComponentPropsWithoutRef<"div">) {
  const box = useRef<HTMLDivElement>(null);
  useHug(box);
  return <div ref={box} {...props} />;
}
