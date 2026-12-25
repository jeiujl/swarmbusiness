import { cn } from "@/lib/cn";

export interface TypingDotsProps {
  /** Whose side of the thread the dots are on. */
  from: "ringback" | "caller";
}

/** Somebody is about to text. Hidden from screen readers, which hear the message itself instead. */
export function TypingDots({ from }: TypingDotsProps) {
  const ours = from === "ringback";
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-9 w-fit animate-message items-center gap-1 px-3.5",
        ours
          ? "self-start rounded-l-md rounded-r-bubble border border-l-3 border-steel-200 border-l-hivis bg-white text-steel-500"
          : "self-end rounded-bubble rounded-br-md bg-navy-800 text-white",
      )}
    >
      {["", "[animation-delay:160ms]", "[animation-delay:320ms]"].map((delay) => (
        <span
          key={delay}
          className={cn("size-1.5 animate-typing rounded-full bg-current", delay)}
        />
      ))}
    </div>
  );
}
