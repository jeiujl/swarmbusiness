/** Short marks such as "Landline" or "Duplicate", next to a name. */
export function Tags({ tags }: { tags: string[] }) {
  return tags.map((tag) => (
    <span
      key={tag}
      className="shrink-0 rounded-xs border px-1 text-2xs leading-3.5 whitespace-nowrap text-ink-2"
    >
      {tag}
    </span>
  ));
}
