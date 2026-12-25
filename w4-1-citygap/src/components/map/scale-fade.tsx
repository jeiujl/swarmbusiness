"use client";

import { useRef, type ReactNode, type SVGProps } from "react";
import { useCameraFrame } from "./map-context";

/** How much of a detail shows, from 0 to 1. `from` is in pixels per map unit. */
export const presence = (scale: number, from: number) =>
  Math.min(1, Math.max(0, (scale / from - 0.8) / 0.4));

/** Detail that appears as the map comes closer. */
export function ScaleFade({
  from,
  children,
  ...props
}: { from: number; children: ReactNode } & SVGProps<SVGGElement>) {
  const group = useRef<SVGGElement>(null);
  useCameraFrame(({ scale }) => {
    const opacity = presence(scale, from);
    const { style } = group.current!;
    style.display = opacity === 0 ? "none" : "";
    style.opacity = opacity === 1 ? "" : opacity.toFixed(2);
  });
  return (
    <g ref={group} {...props}>
      {children}
    </g>
  );
}
