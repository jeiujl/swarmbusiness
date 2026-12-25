import { capitalize, money } from "@/lib/sim/text";
import type { SplitCard } from "@/lib/sim/types";
import { Clock, Pencil, Tick } from "./marks";
import { Face, Foot, Fresh, type Standing } from "./parts";

const STANDING: Record<SplitCard["state"], Standing> = {
  draft: { tone: "wait", mark: <Pencil />, text: "Draft" },
  requested: { tone: "wait", mark: <Clock />, text: "Requested" },
  paid: { tone: "good", mark: <Tick />, text: "Paid" },
};

/**
 * The receipt, torn into one slip each. Nobody has theirs until it's been sent,
 * and theirs comes back marked once they've paid.
 */
export function Split({ card: c }: { card: SplitCard }) {
  const total = money(c.totalCents);
  return (
    <>
      <div className="phone-card-body">
        <p className="phone-card-line">
          <b className="phone-card-title">{c.place}</b>
          <b className="phone-card-title phone-card-sum">
            <Fresh on={total}>{total}</Fresh>
          </b>
        </p>
        <p className="phone-card-note">
          <Fresh on={c.note}>{c.note}</Fresh>
        </p>
      </div>
      <ul className="phone-slips" data-pair={c.shares.length === 2}>
        {c.shares.map((s) => (
          <li key={s.who} className="phone-slip" data-mine={s.who === "You"}>
            <div className="phone-slip-paper">
              <p className="phone-slip-who">
                <Face name={s.who} size={22} />
                {s.who}
              </p>
              <Fresh on={s.items} className="phone-slip-items">
                {s.items.split(", ").map((item) => (
                  <span key={item} className="phone-slip-item">
                    {capitalize(item)}
                  </span>
                ))}
              </Fresh>
              <b className="phone-slip-cents">
                <Fresh on={s.cents}>{money(s.cents)}</Fresh>
              </b>
              <Tick size={20} />
            </div>
          </li>
        ))}
      </ul>
      <Foot {...STANDING[c.state]} />
    </>
  );
}
