"use client";

/* This page replaces the root layout, so the app's styles, fonts and theme are not there. */
const STYLES = `
  :root { color-scheme: light; --paper: #f4f1ea; --ink: #14213d; --ink-2: #434e68; --rule: rgb(20 33 61 / 0.13); }
  @media (prefers-color-scheme: dark) {
    :root { color-scheme: dark; --paper: #111c34; --ink: #ede8dc; --ink-2: #bcc3d2; --rule: rgb(127 162 194 / 0.2); }
  }
  body {
    margin: 0; min-height: 100dvh; box-sizing: border-box; padding: 18px; display: flex;
    background: var(--paper); color: var(--ink); font: 14px/1.5 system-ui, sans-serif;
  }
  main {
    flex: 1; display: flex; align-items: flex-end; justify-content: flex-end; border: 1px solid var(--ink);
    background: linear-gradient(var(--rule) 1px, transparent 1px) 0 0 / 130px 130px,
      linear-gradient(90deg, var(--rule) 1px, transparent 1px) 0 0 / 130px 130px;
  }
  section { max-width: 20rem; padding: 16px; border: solid var(--ink); border-width: 1px 0 0 1px; background: var(--paper); }
  h1 { margin: 0; font: 600 22px/1.25 Georgia, serif; }
  p { margin: 6px 0 14px; color: var(--ink-2); }
  button {
    height: 44px; padding: 0 18px; border: 0; border-radius: 3px; background: var(--ink); color: var(--paper);
    font: 500 14px system-ui, sans-serif; cursor: pointer;
  }
  button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
`;

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en-CA">
      <head>
        <title>CityGap stopped working</title>
        <style>{STYLES}</style>
      </head>
      <body>
        <main>
          <section role="alert">
            <h1>CityGap stopped working</h1>
            <p>Try again. If it fails again, close this tab and open CityGap in a new one.</p>
            <button type="button" onClick={retry}>
              Try again
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
