import qrcode from "qrcode-generator";
import { useMemo } from "react";

/** Cameras need four clear modules on every side to find the code. */
const QUIET = 4;

function draw(url: string) {
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let w = 0;
      while (x + w < n && qr.isDark(y, x + w)) w++;
      if (w) d += `M${x + QUIET} ${y + QUIET}h${w}v1h-${w}z`;
      x += w;
    }
  }
  return { d, size: n + QUIET * 2 };
}

/** An invite link as a QR code. Always dark on white, because plenty of cameras give up on inverted ones. */
export function InviteCode({ url }: { url: string }) {
  const { d, size } = useMemo(() => draw(url), [url]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code for your invite link" shapeRendering="crispEdges">
      <path d={`M0 0h${size}v${size}h-${size}z`} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
