import qrcode from "qrcode-generator";
import { cn } from "@/lib/cn";
import { compactCard } from "@/lib/vcard";

/** Cameras need four clear modules on every side to find the code. */
const QUIET = 4;

/** The whole code as one path, with neighbouring modules drawn as a single bar. */
function draw(data: string) {
  const qr = qrcode(0, "M");
  qr.addData(data);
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

const code = draw(compactCard());

/** TextPilot's contact card, for a phone's camera. Always dark on white: plenty of scanners give up on inverted codes. */
export function QrCode({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${code.size} ${code.size}`}
      role="img"
      aria-label="QR code that saves TextPilot as a contact"
      shapeRendering="crispEdges"
      className={cn("bg-white", className)}
    >
      <path d={code.d} fill="#000" />
    </svg>
  );
}
