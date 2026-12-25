"use client";

import { useRef, type ReactNode } from "react";
import { useCameraFrame } from "./map-context";

/** What is drawn in map units. While the map moves, nothing in here changes but this group. */
export function CameraGroup({ children }: { children: ReactNode }) {
  const group = useRef<SVGGElement>(null);
  useCameraFrame(({ scale, x, y }) => {
    group.current!.setAttribute("transform", `matrix(${scale} 0 0 ${scale} ${x} ${y})`);
  });
  return <g ref={group}>{children}</g>;
}
