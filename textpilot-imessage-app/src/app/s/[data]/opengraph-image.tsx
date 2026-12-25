import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { Face } from "@/lib/share/pen";
import { openShared } from "@/lib/share/opened";
import { pictureOf } from "@/lib/share/picture";
import { siteUrl } from "@/lib/site";

export const alt = "A conversation with TextPilot, and what came of it";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const font = (name: string) => readFile(join(process.cwd(), `src/fonts/${name}.woff`));
const [serif, regular, semibold] = await Promise.all([font("og-instrument-serif"), font("og-inter-400"), font("og-inter-600")]);

const FONTS = [
  { name: "Instrument Serif", data: serif, weight: 400, style: "normal" },
  { name: "Inter", data: regular, weight: 400, style: "normal" },
  { name: "Inter", data: semibold, weight: 600, style: "normal" },
] as const;

const FACES: Record<Face, { fontFamily: string; fontWeight: 400 | 600 }> = {
  serif: { fontFamily: "Instrument Serif", fontWeight: 400 },
  regular: { fontFamily: "Inter", fontWeight: 400 },
  semibold: { fontFamily: "Inter", fontWeight: 600 },
};

const site = siteUrl().replace(/^https?:\/\/(www\.)?/, "");

export default async function Image({ params }: { params: Promise<{ data: string }> }) {
  const { svg, words, ground } = pictureOf(await openShared((await params).data), site);
  return new ImageResponse(
    (
      <div style={{ position: "relative", display: "flex", width: "100%", height: "100%", background: ground }}>
        <img alt="" src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} {...size} style={{ position: "absolute", top: 0, left: 0 }} />
        {words.map(({ text, x, y, type, color, alpha }, i) => (
          <div
            key={i}
            style={{
              ...FACES[type.face],
              position: "absolute",
              left: x,
              top: y,
              fontSize: type.size,
              lineHeight: 1,
              letterSpacing: type.track,
              whiteSpace: "pre",
              color,
              opacity: alpha,
            }}
          >
            {text}
          </div>
        ))}
      </div>
    ),
    { ...size, fonts: [...FONTS] },
  );
}
