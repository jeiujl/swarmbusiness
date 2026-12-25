"use client";

import { useRef, type ReactNode, type SVGProps } from "react";
import { useCameraFrame } from "./map-context";

/** Detail that appears as the map comes closer. `from` is in pixels per map unit. */
export function ScaleFade({
  from,
  children,
  ...props
}: { from: number; children: ReactNode } & SVGProps<SVGGElement>) {
  const group = useRef<SVGGElement>(null);
  useCameraFrame(({ scale }) => {
    const opacity = Math.min(1, Math.max(0, (scale / from - 0.8) / 0.4));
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
