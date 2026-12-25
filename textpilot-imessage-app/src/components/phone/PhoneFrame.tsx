import type { ComponentPropsWithRef } from "react";
import { cn } from "@/lib/cn";
import "./frame.css";

export type PhoneFinish = "mist" | "white" | "sage" | "lavender" | "black";

/** Along the left edge and the right, from the top of the body, in points. */
const LEFT_KEYS = [
  { top: 185, height: 42 },
  { top: 257, height: 67 },
  { top: 343, height: 67 },
];

/**
 * An iPhone 17 with whatever you put in it as the screen, at 402 × 874 points.
 * It fits the width it is given and `--phone-max-h`, and its box is the size
 * you see. Without a finish it is mist in light mode and black in dark mode.
 */
export function PhoneFrame({
  children,
  finish,
  className,
  ...rest
}: { finish?: PhoneFinish } & ComponentPropsWithRef<"div">) {
  return (
    <div className={cn("phone-fit", className)} {...rest}>
      <div className="phone-body" data-finish={finish}>
        {LEFT_KEYS.map((key) => (
          <span key={key.top} className="phone-key" data-side="left" style={key} />
        ))}
        <span className="phone-key" data-side="right" style={{ top: 280, height: 106 }} />
        <div className="phone-band">
          <span className="phone-break" style={{ left: 0, top: 96, width: 5.1, height: 5 }} />
          <span className="phone-break" style={{ right: 0, top: 802, width: 5.1, height: 5 }} />
          <span className="phone-break" style={{ left: 336, top: 0, width: 5, height: 5.1 }} />
          <span className="phone-break" style={{ left: 90, bottom: 0, width: 5, height: 5.1 }} />
          <span className="phone-camera-key" style={{ top: 548, height: 98 }} />
        </div>
        <div className="phone-glass">
          <span className="phone-earpiece" />
        </div>
        <div className="phone-screen">{children}</div>
        <span className="phone-island" />
      </div>
    </div>
  );
}
