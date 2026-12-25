/** Two sheets of an order form: the white copy lying on the canary copy. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect width="32" height="32" rx="6" className="fill-ink" />
      <path d="M12 7h12v15H12z" className="fill-canary-2" />
      <path d="M8 11h12v15H8z" className="fill-paper" />
      <path d="M11 16h6M11 20h6" strokeWidth="1.8" className="stroke-ink" />
    </svg>
  );
}
