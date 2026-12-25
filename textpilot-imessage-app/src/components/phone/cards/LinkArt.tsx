import { useId } from "react";
import { PilotMark } from "@/components/ui/PilotMark";
import { PLANS } from "@/content/pricing";
import { bubblePath } from "@/lib/bubble";
import type { LinkCard } from "@/lib/sim/types";

/** Everything here is made from the one shape the product has: a message. */
export function LinkArt({ art }: { art: LinkCard["art"] }) {
  const id = useId();
  if (art === "contact") {
    return (
      <span className="phone-card-art phone-link-art" data-art="contact" aria-hidden="true">
        <PilotMark size={84} />
      </span>
    );
  }
  return (
    <span className="phone-card-art phone-link-art" data-art={art} aria-hidden="true">
      <svg viewBox="0 0 280 130" focusable="false">
        <defs>
          <linearGradient id={`${id}sent`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--bubble-top)" />
            <stop offset="1" stopColor="var(--bubble-bottom)" />
          </linearGradient>
        </defs>
        {art === "pricing" && <Plans fill={`url(#${id}sent)`} />}
        {art === "privacy" && <Keep fill={`url(#${id}sent)`} />}
        {art === "waitlist" && <Queue fill={`url(#${id}sent)`} />}
      </svg>
    </span>
  );
}

/** What each plan costs a month, said in three sizes. */
const Plans = ({ fill }: { fill: string }) => (
  <g fontWeight="600" textAnchor="middle" letterSpacing="-0.8">
    {PLANS.map((plan, i) => {
      const height = 40 + i * 14;
      const last = i === PLANS.length - 1;
      return (
        <g key={plan.id}>
          <path d={bubblePath(28 + i * 78, 98 - height, 68, height, { side: last ? "right" : "left" })} fill={last ? fill : "var(--quiet)"} />
          <text x={62 + i * 78} y={105 - height / 2} fontSize="20" fill={last ? "#fff" : "var(--quiet-ink)"}>
            ${plan.monthly}
          </text>
        </g>
      );
    })}
  </g>
);

/** A message with a lock on it, and you have the key. */
const Keep = ({ fill }: { fill: string }) => (
  <>
    <path d="M120 60V46a20 20 0 0 1 40 0v14" fill="none" stroke="var(--shackle)" strokeWidth="9" strokeLinecap="round" />
    <path d={bubblePath(98, 52, 84, 54)} fill={fill} />
    <circle cx="140" cy="75" r="6.5" fill="#fff" />
    <path d="M140 76v13" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
  </>
);

/** One of them is yours. */
const Queue = ({ fill }: { fill: string }) => (
  <>
    {[0, 1, 2].map((i) => (
      <path key={i} d={bubblePath(26 + i * 56, 50, 44, 32, { side: "left", scale: 0.76 })} fill="var(--quiet)" opacity={0.45 + i * 0.27} />
    ))}
    <path d={bubblePath(198, 42, 58, 42)} fill={fill} />
    <path d="M227 54v18M218 63h18" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
  </>
);
