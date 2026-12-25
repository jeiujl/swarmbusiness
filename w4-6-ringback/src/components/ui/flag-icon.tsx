/** The emergency pennant. Solid, so it still reads at 12px. */
export function FlagIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M1.5 0h1.7v12H1.5zM4 1h7.2L9 4l2.2 3H4z" />
    </svg>
  );
}
