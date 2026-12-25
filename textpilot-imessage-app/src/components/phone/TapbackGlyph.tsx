import { useId } from "react";
import type { Tapback } from "@/lib/sim/types";

/** In the order iOS shows them. */
export const TAPBACKS: { id: Tapback; name: string; did: string }[] = [
  { id: "heart", name: "Love", did: "loved" },
  { id: "like", name: "Like", did: "liked" },
  { id: "dislike", name: "Dislike", did: "disliked" },
  { id: "laugh", name: "Laugh", did: "laughed at" },
  { id: "emphasize", name: "Emphasize", did: "emphasized" },
  { id: "question", name: "Question", did: "questioned" },
];

const COLOURS: Record<Tapback, [string, string, string]> = {
  heart: ["#ff9ad5", "#ff57ad", "#e83e97"],
  like: ["#ffdc5e", "#fcb52b", "#d78a10"],
  dislike: ["#ffcf57", "#f79a2a", "#cf7210"],
  laugh: ["#5fd3ff", "#1ea4f4", "#0c7fce"],
  emphasize: ["#ff8f86", "#f2473f", "#c92a25"],
  question: ["#c9a5ff", "#9460f0", "#7140cf"],
};

/* A fist seen from the side: thumb, four folded fingers, a little of the wrist. */
const FIST =
  "M8.3 12.7c2.3-1.1 3.9-3.5 4.5-6.6.4-2.1 1-3.5 2.7-3.5 2.1 0 2.9 2 2.6 4.3-.2 1.3-.6 2.5-1.1 3.6h5.2c1.7 0 2.8 1.1 2.8 2.5 0 1-.5 1.8-1.3 2.2.8.5 1.2 1.3 1.1 2.2-.1 1.1-.8 1.9-1.7 2.2.5.6.6 1.3.4 2.1-.2.9-.9 1.5-1.8 1.7.1 1.7-1.1 2.5-2.9 2.5h-5.3c-2.2 0-3.7-.7-5.2-1.5V12.7Z";

function Fist({ fill, edge }: { fill: string; edge: string }) {
  return (
    <>
      <path d="M3.5 13.7c0-.7.5-1.2 1.2-1.2h3.6v12.7H4.7c-.7 0-1.2-.5-1.2-1.2V13.7Z" fill={fill} />
      <path d={FIST} fill={fill} />
      <g stroke={edge} strokeWidth="0.95" strokeLinecap="round" fill="none" opacity="0.72">
        <path d="M17 10.5h-2.2M23.6 15.2h-4.5M23 19.6h-4M21.6 23.4h-3.3" />
      </g>
    </>
  );
}

/** One of the six classic reactions, as a small drawn object. */
export function TapbackGlyph({ id, size = 24 }: { id: Tapback; size?: number }) {
  const key = useId();
  const [light, deep, edge] = COLOURS[id];
  const fill = `url(#${key})`;
  return (
    <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true" focusable="false" style={{ display: "block" }}>
      <defs>
        <linearGradient id={key} x1="0" y1="2" x2="0" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={deep} />
        </linearGradient>
      </defs>
      {id === "heart" && (
        <path
          d="M14 25.2C7.9 21 2.7 16.7 2.7 10.9c0-3.7 2.7-6.5 6.1-6.5 2.2 0 4.1 1.1 5.2 3 1.1-1.9 3-3 5.2-3 3.4 0 6.1 2.8 6.1 6.5 0 5.8-5.2 10.1-11.3 14.3Z"
          fill={fill}
        />
      )}
      {id === "like" && (
        <g transform="rotate(-6 14 14)">
          <Fist fill={fill} edge={edge} />
        </g>
      )}
      {id === "dislike" && (
        <g transform="rotate(6 14 14) matrix(1 0 0 -1 0 28)">
          <Fist fill={fill} edge={edge} />
        </g>
      )}
      {id === "laugh" && (
        <g fill={fill} stroke={edge} strokeWidth="0.35" fontWeight="900" textAnchor="middle" style={{ letterSpacing: "-0.03em" }}>
          <text x="13.4" y="13.9" fontSize="14.2" transform="rotate(-7 13 9)">
            HA
          </text>
          <text x="15.2" y="25.4" fontSize="11.6" transform="rotate(5 15 21)">
            HA
          </text>
        </g>
      )}
      {id === "emphasize" && (
        <g fill={fill}>
          <g transform="rotate(5 9 14)">
            <path d="M5.7 5.3c-.2-1.9 1.2-3.2 3.1-3.2s3.3 1.3 3.1 3.2l-1.3 11.2c-.1 1-.8 1.7-1.8 1.7s-1.7-.7-1.8-1.7L5.7 5.3Z" />
            <circle cx="8.8" cy="22.9" r="2.8" />
          </g>
          <g transform="rotate(8 19 14)">
            <path d="M16.4 5.3c-.2-1.9 1.2-3.2 3.1-3.2s3.3 1.3 3.1 3.2l-1.3 11.2c-.1 1-.8 1.7-1.8 1.7s-1.7-.7-1.8-1.7L16.4 5.3Z" />
            <circle cx="19.5" cy="22.9" r="2.8" />
          </g>
        </g>
      )}
      {id === "question" && (
        <>
          <path d="M8.2 8.7c.2-3.1 2.6-5 6-5 3.5 0 5.9 1.9 5.9 4.9 0 4.2-5.7 4.3-5.7 8.3" fill="none" stroke={fill} strokeWidth="4.3" strokeLinecap="round" />
          <circle cx="14.3" cy="23.4" r="2.7" fill={fill} />
        </>
      )}
    </svg>
  );
}
