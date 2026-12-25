import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE } from "@/content/site";
import { BUBBLE, bubblePath, type BubbleSide } from "@/lib/bubble";
import { tableMeasure } from "@/lib/share/metrics";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Word for word what the thread says when you try it. */
const THREAD: { side: BubbleSide; lines: string[] }[] = [
  { side: "right", lines: ["Book dinner for 4 Friday"] },
  { side: "left", lines: ["Osteria Lena can do 7:30", "and will hold it for half an", "hour. Want it?"] },
  { side: "right", lines: ["Book it"] },
  { side: "left", lines: ["Booked. Osteria Lena,", "Friday at 7:30, table for 4."] },
];

export const alt = `${SITE.tagline} Someone texts ${SITE.name} “Book dinner for 4 Friday”, says “Book it” to the table it finds, and it’s booked.`;

const MARGIN = 72;
const COLUMN = { left: 690, right: size.width - MARGIN };

const points = (lines: string[]) => BUBBLE.padY * 2 + BUBBLE.lineHeight * lines.length;
/** As large as fits, so it still reads when a phone shows this card a quarter of its size. */
const SCALE = (size.height - MARGIN * 2) / THREAD.reduce((sum, { lines }) => sum + points(lines) + BUBBLE.gapOther, -BUBBLE.gapOther);

const [mark, serif, regular, semibold] = await Promise.all([
  readFile(join(process.cwd(), "src/app/icon.svg"), "base64"),
  readFile(join(process.cwd(), "src/fonts/og-instrument-serif.woff")),
  readFile(join(process.cwd(), "src/fonts/og-inter-400.woff")),
  readFile(join(process.cwd(), "src/fonts/og-inter-600.woff")),
]);

const bubbles = THREAD.map(({ side, lines }, i) => {
  const text = Math.max(...lines.map((line) => tableMeasure(line, { face: "regular", size: BUBBLE.fontSize, track: BUBBLE.tracking })));
  const w = (text + BUBBLE.padX * 2) * SCALE;
  const above = THREAD.slice(0, i).reduce((sum, before) => sum + points(before.lines) + BUBBLE.gapOther, 0);
  return { side, lines, w, h: points(lines) * SCALE, x: side === "right" ? COLUMN.right - w : COLUMN.left, y: MARGIN + above * SCALE };
});

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#ffffff", color: "#1d1d1f" }}>
      <div style={{ display: "flex", position: "absolute", left: MARGIN, top: MARGIN, alignItems: "center", gap: 18 }}>
        <img src={`data:image/svg+xml;base64,${mark}`} width={56} height={56} alt="" />
        <div style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 36, letterSpacing: "-0.02em" }}>{SITE.name}</div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: MARGIN - 4,
          bottom: MARGIN - 17,
          fontFamily: "Instrument Serif",
          fontSize: 104,
          lineHeight: 0.96,
          letterSpacing: "-0.02em",
        }}
      >
        {SITE.tagline.split(/(?<=\.)\s/).map((line) => (
          <div key={line}>{line}</div>
        ))}
      </div>
      <svg width={size.width} height={size.height} viewBox={`0 0 ${size.width} ${size.height}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <linearGradient id="sent" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={size.height}>
            <stop offset="0" stopColor="#56c0fb" />
            <stop offset="1" stopColor="#0a88ff" />
          </linearGradient>
        </defs>
        {bubbles.map(({ side, x, y, w, h }) => (
          <path key={y} d={bubblePath(x, y, w, h, { side, scale: SCALE })} fill={side === "right" ? "url(#sent)" : "#e9e9eb"} />
        ))}
      </svg>
      {bubbles.map(({ side, lines, x, y }) => (
        <div
          key={y}
          style={{
            display: "flex",
            flexDirection: "column",
            position: "absolute",
            left: x + BUBBLE.padX * SCALE,
            top: y + BUBBLE.padY * SCALE,
            fontFamily: "Inter",
            fontSize: BUBBLE.fontSize * SCALE,
            lineHeight: `${BUBBLE.lineHeight * SCALE}px`,
            letterSpacing: BUBBLE.tracking * SCALE,
            color: side === "right" ? "#ffffff" : "#000000",
          }}
        >
          {lines.map((line) => (
            <div key={line} style={{ whiteSpace: "nowrap" }}>
              {line}
            </div>
          ))}
        </div>
      ))}
    </div>,
    {
      ...size,
      fonts: [
        { name: "Instrument Serif", data: serif, weight: 400, style: "normal" },
        { name: "Inter", data: regular, weight: 400, style: "normal" },
        { name: "Inter", data: semibold, weight: 600, style: "normal" },
      ],
    },
  );
}
