"use client";

import { useId } from "react";
import { UnsentText } from "@/components/ui/UnsentText";
import { textFromPage } from "@/lib/sim/page";
import { sim, useSim } from "@/lib/sim/store";
import { Note, Title } from "../Row";
import { rules, suggestions, type Rule } from "../view";

export function Automations() {
  const all = useSim((s) => rules(s.world));
  const ideas = useSim((s) => suggestions(s.world));
  return (
    <>
      <ul className="drawer-list">
        {all.map((rule) => (
          <RuleRow key={rule.key} rule={rule} />
        ))}
      </ul>
      {ideas.length > 0 && (
        <div className="drawer-ideas" data-flow>
          <p className="drawer-note">Text it to set one up.</p>
          {ideas.map((idea) => (
            <UnsentText key={idea.key} text={idea.text} className="drawer-unsent" />
          ))}
        </div>
      )}
    </>
  );
}

/** Switching off cancels it. Switching back on undoes that while it can, and otherwise asks for it again. */
function flip(rule: Rule, el: Element) {
  if (rule.on) return sim().cancelNudge(rule.key);
  const { undo, world } = sim();
  const last = world.log.at(-1);
  if (undo && last?.t === "nudge" && last.key === rule.key) sim().undoLast();
  else textFromPage(rule.again, { el });
}

function RuleRow({ rule }: { rule: Rule }) {
  const text = useId();
  const status = useId();
  return (
    <li className="drawer-row" data-flow data-rule={rule.key} data-look={rule.on ? undefined : "past"}>
      <span className="drawer-lead">
        <button
          type="button"
          role="switch"
          className="drawer-switch"
          aria-checked={rule.on}
          aria-labelledby={text}
          aria-describedby={status}
          onClick={(e) => flip(rule, e.currentTarget)}
        />
      </span>
      <div className="drawer-body">
        <div className="drawer-fact">
          <Title id={text}>{rule.text}</Title>
          <span id={status}>
            <Note part="when">{rule.on ? rule.status : "Off"}</Note>
          </span>
        </div>
      </div>
    </li>
  );
}
