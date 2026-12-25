/**
 * Paper size and margins, and white paper in both themes: things only a stylesheet can say. They
 * are part of the page, because a file this small is still a download for every page that links here.
 */
export function PrintPage({ name = "", rules }: { name?: string; rules: string }) {
  return (
    <style>
      {`@page ${name} { ${rules} } @media print { html[data-theme], body { background: #fff; color-scheme: light; } }`}
    </style>
  );
}
