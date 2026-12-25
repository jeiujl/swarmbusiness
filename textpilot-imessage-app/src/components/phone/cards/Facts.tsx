import type { FactsCard } from "@/lib/sim/types";

export function Facts({ card: c }: { card: FactsCard }) {
  return (
    <div className="phone-card-body phone-facts">
      <p className="phone-card-title">{c.title}</p>
      <ul>
        {c.items.map((item, i) => (
          <li key={i} dir="auto">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
