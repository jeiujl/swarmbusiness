import { ImageResponse } from "next/og";
import { COLORS } from "@/components/shell/brand";
import { LogoImage } from "@/components/shell/logo";

/** 180 is the iPhone home screen. The manifest uses the other two for Android. */
const SIDES = [180, 192, 512];

export function generateImageMetadata() {
  return SIDES.map((side) => ({
    id: String(side),
    size: { width: side, height: side },
    contentType: "image/png",
  }));
}

export default async function AppleIcon({ id }: { id: Promise<string> }) {
  const side = Number(await id);
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
        background: COLORS.canvas,
      }}
    >
      {/* Half the tile, so a phone may crop it to a circle without touching the mark. */}
      <LogoImage size={Math.round(side / 32) * 16} />
    </div>,
    { width: side, height: side },
  );
}
