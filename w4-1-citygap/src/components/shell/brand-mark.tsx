/** Four city blocks, one of them still empty. */
export function BrandMark({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 18 18" width={size} height={size} aria-hidden="true" className={className}>
      <path d="M1 1h7v7H1zM10 1h7v7h-7zM1 10h7v7H1z" fill="currentColor" />
      <path d="M11 11h5v5h-5z" fill="none" stroke="var(--signal)" strokeWidth="2" />
    </svg>
  );
}
