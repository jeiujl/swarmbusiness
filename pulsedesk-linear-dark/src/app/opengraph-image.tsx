import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { COLORS, NAME } from "@/components/shell/brand";
import { LogoImage } from "@/components/shell/logo";
import { multiples } from "@/components/ui/ruler-geometry";

export const alt = "The call you missed, answered in 4 seconds.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const font = (file: string) => readFile(join(process.cwd(), "src/fonts", file));

const MARGIN = 72;
const BASELINE = 536;
const PX_PER_SECOND = 190;
const ANSWERED_MS = 4000;
/** The ruler runs off the right edge: time goes on for the ones who are still waiting. */
const TICKS = multiples(100, ((size.width - MARGIN) / PX_PER_SECOND) * 1000);

const xOf = (ms: number) => MARGIN + (ms / 1000) * PX_PER_SECOND;

/** A phone shows this about 300px wide, so everything is four times larger than it looks here. */
export default async function LinkPreview() {
  const [inter, mono] = await Promise.all([
    font("InterDisplay-SemiBold.otf"),
    font("GeistMono-Medium.ttf"),
  ]);
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        position: "relative",
        background: COLORS.canvas,
        color: COLORS.ink,
        fontFamily: "Inter",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          position: "absolute",
          /* The mark's first tick starts a sixteenth in. */
          left: MARGIN - 40 / 16,
          top: 60,
          fontSize: 38,
          letterSpacing: "-0.01em",
        }}
      >
        <LogoImage size={40} />
        {NAME}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: MARGIN - 2,
          top: 150,
          fontSize: 98,
          lineHeight: 1.06,
          letterSpacing: "-0.03em",
        }}
      >
        <span>The call you missed,</span>
        <span>answered in 4 seconds.</span>
      </div>
      <Ruler />
    </div>,
    {
      ...size,
      fonts: [
        { name: "Inter", data: inter, weight: 600, style: "normal" },
        { name: "Geist Mono", data: mono, weight: 500, style: "normal" },
      ],
    },
  );
}

function Ruler() {
  const answered = xOf(ANSWERED_MS);
  const tall = (ms: number) => (ms % 1000 === 0 ? 60 : ms % 500 === 0 ? 40 : 22);
  const upTo = (from: number, to: number) =>
    TICKS.filter((ms) => ms >= from && ms < to)
      .map((ms) => `M${xOf(ms)} ${BASELINE - tall(ms)}h3v${tall(ms)}h-3z`)
      .join("");
  return (
    <div style={{ display: "flex" }}>
      <svg
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <path d={upTo(ANSWERED_MS, Infinity)} fill={COLORS.ink4} />
        <rect
          x={answered}
          y={BASELINE - 3}
          width={size.width - answered}
          height={3}
          fill={COLORS.ink4}
        />
        <path d={upTo(0, ANSWERED_MS)} fill={COLORS.ink} />
        <rect x={MARGIN} y={BASELINE - 3} width={answered - MARGIN} height={3} fill={COLORS.ink} />
        <rect x={answered - 1} y={BASELINE - 120} width={5} height={120} fill={COLORS.answered} />
        <circle cx={answered + 1.5} cy={BASELINE - 120} r={13} fill={COLORS.answered} />
      </svg>
      {TICKS.filter((ms) => ms % 1000 === 0).map((ms) => (
        <span
          key={ms}
          style={{
            position: "absolute",
            left: ms === 0 ? MARGIN : xOf(ms) - 60,
            top: BASELINE + 10,
            width: 120,
            display: "flex",
            justifyContent: ms === 0 ? "flex-start" : "center",
            fontFamily: "Geist Mono",
            fontSize: 32,
            color: ms === ANSWERED_MS ? COLORS.ink : COLORS.ink3,
          }}
        >
          {`${ms / 1000}s`}
        </span>
      ))}
    </div>
  );
}
