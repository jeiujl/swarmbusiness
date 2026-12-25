import { useId } from "react";
import type { BriefingCard } from "@/lib/sim/types";

const W = 280;
const H = 112;

/** The sky this morning. The left side stays dark enough for white figures to sit on. */
export function Sky({ icon }: { icon: BriefingCard["weather"]["icon"] }) {
  const id = useId();
  const fill = (name: string) => `url(#${id}${name})`;
  return (
    <svg className="phone-sky" data-sky={icon} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}air`} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stopColor="var(--air-0)" />
          <stop offset="1" stopColor="var(--air-1)" />
        </linearGradient>
        <radialGradient id={`${id}sun`}>
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.32" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}bank`}>
          <stop offset="0" stopColor="#eef3f6" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#e6edf1" stopOpacity="0.6" />
          <stop offset="1" stopColor="#dfe8ed" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}cloud`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--cloud-0)" />
          <stop offset="1" stopColor="var(--cloud-1)" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={fill("air")} />
      {icon === "sun" && (
        <>
          <circle cx="224" cy="42" r="86" fill={fill("sun")} />
          <circle cx="224" cy="42" r="17" fill="#fffbe9" />
        </>
      )}
      {icon === "fog" && (
        <>
          <circle cx="228" cy="34" r="74" fill={fill("sun")} />
          <circle cx="228" cy="34" r="12.5" fill="#fffaf0" />
          <ellipse cx="262" cy="60" rx="74" ry="13" fill={fill("bank")} opacity="0.7" />
          <Bridge />
          <g fill={fill("bank")}>
            <ellipse cx="206" cy="84" rx="60" ry="13" opacity="0.8" />
            <ellipse cx="270" cy="90" rx="86" ry="20" />
            <ellipse cx="176" cy="104" rx="104" ry="17" opacity="0.8" />
            <ellipse cx="252" cy="110" rx="110" ry="24" />
          </g>
        </>
      )}
      {(icon === "cloud" || icon === "rain") && (
        <g fill={fill("cloud")}>
          <Cloud x={168} y={6} scale={1.05} />
          <Cloud x={226} y={26} scale={0.8} />
        </g>
      )}
      {icon === "rain" && (
        <g stroke="#dcebfa" strokeWidth="1.3" strokeLinecap="round" opacity="0.72">
          {[176, 189, 203, 216, 230, 244, 257, 269].map((x, i) => (
            <path key={x} d={`M${x} ${62 + (i % 3) * 9}l-3.6 ${11 + (i % 2) * 4}M${x + 4} ${88 + (i % 2) * 7}l-2.6 9`} />
          ))}
        </g>
      )}
    </svg>
  );
}

const Cloud = ({ x, y, scale }: { x: number; y: number; scale: number }) => (
  <path transform={`translate(${x} ${y}) scale(${scale})`} d="M18 48a15 15 0 0 1-2-29.9A21 21 0 0 1 55.6 14 17 17 0 0 1 78 30a9.5 9.5 0 0 1-3 18H18Z" />
);

/** Two towers and a cable, standing in the fog. */
const Bridge = () => (
  <g stroke="#9b4530" fill="none" strokeLinecap="round">
    <path d="M192.5 104V46M197.5 104V46M192.5 53h5M192.5 64h5M192.5 77h5" strokeWidth="2.2" />
    <path d="M264 104V54M268 104V54M264 60.5h4M264 70.5h4M264 82h4" strokeWidth="1.8" />
    <path d="M150 88Q176 74 195 46.5 232 104 266 54.5 274 66 284 73" strokeWidth="1.2" />
    <path d="M146 92H284" strokeWidth="2.2" />
    <path d="M160 82.5V92M168 77.5V92M176 71V92M184 62V92M204 60V92M212 69V92M220 75V92M228 77.5V92M236 76V92M244 72.5V92M252 67V92M260 61V92M276 67.5V92" strokeWidth="0.7" />
  </g>
);
