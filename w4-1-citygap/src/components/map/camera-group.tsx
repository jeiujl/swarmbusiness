"use client";

import { useRef, type ReactNode } from "react";
import { typeScale } from "./labels";
import { useCameraFrame } from "./map-context";

/** Storefront marks grow a little on the way in, from a dot-sized square to a readable shape. */
function markScale(scale: number): number {
  return Math.min(1.35, Math.max(0.82, 0.82 + 0.16 * Math.log2(scale / 0.45)));
}

/** Everything drawn in map units. The only thing that changes while the map moves is this group. */
export function CameraGroup({ children }: { children: ReactNode }) {
  const group = useRef<SVGGElement>(null);
  useCameraFrame(({ scale, x, y }) => {
    const element = group.current!;
    element.setAttribute("transform", `matrix(${scale} 0 0 ${scale} ${x} ${y})`);
    element.style.setProperty("--unit", (1 / scale).toFixed(6));
    element.style.setProperty("--type", typeScale(scale).toFixed(3));
    element.style.setProperty("--mark", markScale(scale).toFixed(3));
    element.style.setProperty("--unit-px", `${scale.toFixed(2)}px`);
  });
  return <g ref={group}>{children}</g>;
}
