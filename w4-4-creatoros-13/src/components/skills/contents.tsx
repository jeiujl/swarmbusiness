"use client";

import { useEffect, useState } from "react";

interface Entry {
  id: string;
  title: string;
}

/** Links to the parts of a file. The part being read is marked. */
export function Contents({ entries }: { entries: readonly Entry[] }) {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const headings = entries.flatMap(({ id }) => document.getElementById(id) ?? []);
    // A heading counts once it has reached the top third of the window.
    const observer = new IntersectionObserver(
      () => {
        const line = window.innerHeight / 3;
        setCurrent(headings.findLast((heading) => heading.getBoundingClientRect().top < line)?.id ?? null);
      },
      { rootMargin: "0px 0px -66% 0px", threshold: [0, 1] },
    );
    headings.forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
  }, [entries]);

  return (
    <ul>
      {entries.map(({ id, title }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            aria-current={id === current ? "location" : undefined}
            className="flex min-h-9 items-center border-l-2 border-rule pl-4 text-graphite transition-colors hover:text-soot aria-[current]:border-ink aria-[current]:font-medium aria-[current]:text-ink-deep pointer-coarse:min-h-11"
          >
            {title}
          </a>
        </li>
      ))}
    </ul>
  );
}
