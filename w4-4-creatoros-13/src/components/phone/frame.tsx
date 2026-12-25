import type { CSSProperties, ReactNode } from "react";

/**
 * A phone, as a picture of how a draft would look. Nothing on its screen can be
 * pressed: buttons in there are plain text with `aria-hidden`. The real controls
 * go in `beside`, which sits under the phone in a narrow column and next to it
 * in a wide one.
 *
 * Sizes on the screen are in the phone's own pixels, 360 across. See
 * `phone-screen` in globals.css.
 */
export function PhoneFrame({
  label,
  beside,
  reserve = "12rem",
  screen = "bg-sheet",
  children,
}: {
  /** What the picture shows: "Preview of Maya's profile". */
  label: string;
  beside?: ReactNode;
  /** Room to leave in the window for the top bar and `beside`. The phone shrinks until both fit. */
  reserve?: string;
  /** Background of the screen. Match it to whatever touches the top corners. */
  screen?: string;
  children: ReactNode;
}) {
  return (
    <figure aria-label={label} className="@container" style={{ "--reserve": reserve } as CSSProperties}>
      <div className="grid gap-5 @min-[38rem]:grid-cols-[21rem_minmax(0,1fr)] @min-[38rem]:gap-9">
        <div className="relative mx-auto w-[min(100%,21rem,max(16rem,calc((100dvh-var(--reserve))/2)))] self-start @min-[38rem]:mx-0 @min-[38rem]:w-[21rem]">
          <span aria-hidden className="absolute top-[17%] -left-[3px] h-[5%] w-1 rounded-l-sm bg-soot" />
          <span aria-hidden className="absolute top-[25%] -left-[3px] h-[9%] w-1 rounded-l-sm bg-soot" />
          <span aria-hidden className="absolute top-[22%] -right-[3px] h-[11%] w-1 rounded-r-sm bg-soot" />
          <div className="relative rounded-phone bg-soot p-[2px] shadow-lift">
            <div className="rounded-[40px] border border-graphite p-[6px]">
              <div className={`@container aspect-[1/2] overflow-hidden rounded-[33px] ${screen}`}>
                <div className="phone-screen relative flex h-full flex-col">{children}</div>
              </div>
            </div>
          </div>
        </div>
        {beside && <div className="mx-auto w-[min(100%,21rem)] @min-[38rem]:mx-0 @min-[38rem]:w-auto">{beside}</div>}
      </div>
    </figure>
  );
}

/** The strip along the top of the screen, with the camera in it. The time is a grey bar: we don't know it. */
export function StatusBar({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`relative flex h-9 shrink-0 items-end justify-between px-6 pb-1 ${className}`}>
      <Unknown className="h-2 w-8" />
      <span className="absolute top-2.5 left-1/2 size-3.5 -translate-x-1/2 rounded-full bg-soot ring-1 ring-graphite/40" />
      <svg viewBox="0 0 44 12" className="h-3 w-11 text-soot" fill="currentColor">
        <path d="M0 8h3v4H0zM4.6 5.6h3V12h-3zM9.2 3h3v9h-3z" />
        <rect x="21" y="1.5" width="19" height="9.5" rx="2.4" fill="none" stroke="currentColor" />
        <path d="M41.4 4.6h1.6v3.2h-1.6zM22.8 3.3h11v5.9h-11z" />
      </svg>
    </div>
  );
}

/** A number we don't know, such as a follower count. Never make one up. */
export function Unknown({ className = "h-2 w-7" }: { className?: string }) {
  return <span aria-hidden className={`inline-block rounded-full bg-edge/45 ${className}`} />;
}

/** The first letter of someone's name in a plain circle. */
export function Avatar({ name, className = "size-8 text-base" }: { name: string; className?: string }) {
  const letter = /[\p{L}\p{N}]/u.exec(name)?.[0]?.toUpperCase();
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full border border-rule bg-well font-display ${className}`}
    >
      {letter}
    </span>
  );
}
