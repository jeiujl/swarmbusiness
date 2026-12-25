import { cn } from "@/lib/cn";

/** A call going back where it came from: an orange arrow turning around a white handset. */
export function Logomark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn("shrink-0", className)}>
      <path
        d="M27.6 8.26A14 14 0 1 1 7.64 13.43"
        fill="none"
        stroke="var(--color-hivis)"
        strokeWidth="3.8"
      />
      <path d="M15.8 5.1 29.4 1.2 27.4 13.3z" fill="var(--color-hivis)" />
      <path
        transform="translate(20 20.5) rotate(-135)"
        fill="var(--color-white)"
        d="M-8.5 1.4C-8.5-2.4-4.5-4 0-4S8.5-2.4 8.5 1.4v1.5a1.2 1.2 0 0 1-1.42 1.18l-3.1-.58A1.2 1.2 0 0 1 3 2.32V.55C1.2 0-1.2 0-3 .55v1.77a1.2 1.2 0 0 1-.98 1.18l-3.1.58A1.2 1.2 0 0 1-8.5 2.9z"
      />
    </svg>
  );
}
