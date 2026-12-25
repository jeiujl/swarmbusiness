import { ForgetOne, MemoryCount, Verdict } from "./facts";
import { Rehearsal } from "./Rehearsal";
import { Section } from "./Section";
import "./control.css";

/** A promise anyone can make, so this one is a draft the visitor gets to refuse. */
export function Control() {
  return (
    <Section id="control" fog>
      <div className="landing-control">
        <h2 className="font-display text-title">
          <span className="block">Nothing goes out </span>
          <span className="block">without your yes.</span>
        </h2>
        <Rehearsal />
        <ul className="landing-facts">
          <li>
            <p>
              <strong>It asks before it books, buys or sends.</strong> <Verdict />
            </p>
          </li>
          <li>
            <p>
              <strong>You can read everything it remembers.</strong> It’s a list, in plain words.
            </p>
            <MemoryCount />
          </li>
          <li>
            <p>
              <strong>Say forget and it forgets.</strong> There’s no settings page to find.
            </p>
            <ForgetOne />
          </li>
        </ul>
      </div>
    </Section>
  );
}
