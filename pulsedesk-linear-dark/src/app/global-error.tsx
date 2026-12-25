"use client";

import { COLORS, NAME } from "@/components/shell/brand";
import { LogoImage } from "@/components/shell/logo";
import { RECOVERY_HELP, startOver } from "@/components/shell/start-over";

const BUTTON = {
  minHeight: 40,
  padding: "0 14px",
  borderRadius: 6,
  font: "inherit",
  fontWeight: 500,
  cursor: "pointer",
};

/** The last resort. It replaces the whole document, so it cannot count on the stylesheet or the fonts. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeContent: "center",
          padding: 16,
          boxSizing: "border-box",
          background: COLORS.canvas,
          color: COLORS.ink,
          colorScheme: "dark",
          font: "14px/1.55 system-ui, sans-serif",
        }}
      >
        <title>{`${NAME} stopped working`}</title>
        <main style={{ maxWidth: 420 }}>
          <LogoImage size={32} />
          <h1 style={{ margin: "24px 0 6px", fontSize: 20, lineHeight: 1.3, fontWeight: 600 }}>
            {NAME} stopped working
          </h1>
          <p style={{ margin: 0, color: COLORS.ink2 }}>{RECOVERY_HELP}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 20 }}>
            <button
              type="button"
              onClick={retry}
              style={{ ...BUTTON, border: 0, background: COLORS.ink, color: COLORS.canvas }}
            >
              Try again
            </button>
            <button
              type="button"
              onClick={startOver}
              style={{
                ...BUTTON,
                border: `1px solid ${COLORS.ink4}`,
                background: "transparent",
                color: COLORS.ink,
              }}
            >
              Reset sample data
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
