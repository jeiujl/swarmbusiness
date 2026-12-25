/**
 * Simple strokes on a 20 by 20 grid. They take their colour from the text
 * around them. Use one only where words wouldn't fit, and give the button that
 * holds it a label.
 */
const PATHS = {
  menu: "M3 5.5h14M3 10h14M3 14.5h14",
  close: "M5 5l10 10M15 5L5 15",
  chevron: "M5.5 8l4.5 4.5L14.5 8",
  search: "M8.75 14.5a5.75 5.75 0 1 0 0-11.5 5.75 5.75 0 0 0 0 11.5ZM13 13l4 4",
  plus: "M10 4.5v11M4.5 10h11",
  minus: "M4.5 10h11",
  check: "M4.5 10.5l3.5 3.5 7.5-8",
  play: "M6.5 4.2v11.6L15.8 10Z",
  pause: "M7 4.5v11M13 4.5v11",
  previous: "M15 4.8v10.4L7.4 10ZM5 4.8v10.4",
  next: "M5 4.8v10.4L12.6 10ZM15 4.8v10.4",
  back: "M12.5 4.5L7 10l5.5 5.5",
  forward: "M7.5 4.5L13 10l-5.5 5.5",
  heart: "M10 16.2S3.2 12.4 3.2 7.8A3.6 3.6 0 0 1 10 6.2a3.6 3.6 0 0 1 6.8 1.6c0 4.6-6.8 8.4-6.8 8.4Z",
  comment: "M10 3.6a6.6 6.6 0 0 1 5.7 9.9l.8 3-3-.8A6.6 6.6 0 1 1 10 3.6Z",
  share: "M17 3.5L9 11.5M17 3.5l-5 13.2-3-5.2-5.2-3Z",
  save: "M5.5 3.5h9v13L10 12.8l-4.5 3.7Z",
  more: "M4.6 10h.01M10 10h.01M15.4 10h.01",
  grid: "M3.5 3.5h13v13h-13ZM7.8 3.5v13M12.2 3.5v13M3.5 7.8h13M3.5 12.2h13",
  reel: "M3.5 3.5h13v13h-13ZM3.5 7.2h13M7.2 3.5l2 3.7M11.6 3.5l2 3.7M8.4 9.6v4.2l3.6-2.1Z",
  person: "M3.5 3.5h13v13h-13ZM10 11a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6ZM5.8 16.3a4.3 4.3 0 0 1 8.4 0",
  link: "M8.4 11.6a2.8 2.8 0 0 0 4 0l2.8-2.8a2.8 2.8 0 0 0-4-4l-.9.9M11.6 8.4a2.8 2.8 0 0 0-4 0l-2.8 2.8a2.8 2.8 0 0 0 4 4l.9-.9",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  const isSolid = name === "play" || name === "previous" || name === "next";
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      fill={isSolid ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "more" ? 2.4 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
