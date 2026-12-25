"use client";

import type { ReactNode } from "react";
import { planById, yearlyTotal, type Plan } from "@/content/pricing";
import { useJoin, type Billing } from "./join";
import "./pricing.css";

const WAYS: { id: Billing; label: string }[] = [
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
];

/** Both figures are always there, one above the other. Switching rolls the right one into view. Read out, it's one price. */
function Dollars({ plan, billing }: { plan: Plan; billing: Billing }) {
  if (plan.monthly === plan.yearly) return `$${plan.monthly}`;
  return (
    <>
      <span className="sr-only">{`$${plan[billing]}`}</span>
      <span aria-hidden="true">
        $
        <span className="landing-roll">
          {WAYS.map(({ id }) => (
            <span key={id} data-way={id} data-on={id === billing}>
              {plan[id]}
            </span>
          ))}
        </span>
      </span>
    </>
  );
}

/** Takes the heading as children, so the switch can sit across from it. */
export function PricePanel({ children }: { children: ReactNode }) {
  const { billing, choose, plan: chosen } = useJoin();
  const plus = planById("plus");
  const others = [planById("free"), planById("household")];
  const yearly = billing === "yearly";

  const pick = (plan: Plan) => (
    <a href="#waitlist" onClick={() => choose(plan.id, billing)} className={plan === plus ? "landing-solid" : "landing-link"}>
      {plan.cta}
    </a>
  );
  const features = (plan: Plan) => (
    <ul>
      {plan.features.map((feature) => (
        <li key={feature}>{feature}</li>
      ))}
    </ul>
  );

  return (
    <>
      <div className="landing-pricing-top">
        <div>{children}</div>
        <fieldset className="landing-switch">
          <legend className="sr-only">How you’d pay</legend>
          {WAYS.map(({ id, label }) => (
            <label key={id}>
              <input type="radio" name="billing" value={id} checked={billing === id} onChange={() => choose(chosen, id)} />
              {label}
            </label>
          ))}
        </fieldset>
      </div>

      <div className="landing-prices" data-solid>
        <section className="landing-plus" aria-labelledby="plan-plus">
          <div>
            <h3 id="plan-plus">{plus.name}</h3>
            <p>{plus.summary}</p>
          </div>
          <p className="landing-plus-price">
            <span className="font-display text-title">
              <Dollars plan={plus} billing={billing} />
            </span>
            <span>{yearly ? `a month, billed as $${yearlyTotal(plus)} a year` : "a month"}</span>
          </p>
          {features(plus)}
          {pick(plus)}
        </section>

        {others.map((plan) => (
          <section key={plan.id} className="landing-plan" aria-labelledby={`plan-${plan.id}`}>
            <h3 id={`plan-${plan.id}`}>{plan.name}</h3>
            <p className="landing-plan-price">
              <strong>
                <Dollars plan={plan} billing={billing} />
              </strong>{" "}
              {plan.monthly ? "a month" : "for good"}
            </p>
            <p>{plan.summary}</p>
            {features(plan)}
            <p className="landing-plan-pick">
              {pick(plan)}
              {plan.monthly > 0 && yearly && <span>${yearlyTotal(plan)} a year</span>}
            </p>
          </section>
        ))}
      </div>
    </>
  );
}
