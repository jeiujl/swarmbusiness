import { Fragment } from "react";

/** "8:30 PM" stays on one line. */
export function keepTimes(text: string): string {
  return text.replace(/(\d) ([AP]M)\b/g, "$1\u00a0$2");
}

/**
 * Starts the second sentence on a new line when the two do not fit on one. A phone is too narrow for
 * that to help, so there the words just run on.
 */
export function BySentence({ children }: { children: string }) {
  return keepTimes(children)
    .split(/(?<=[.?!]) (?=[A-Z$])/)
    .map((sentence, index) => (
      <Fragment key={index}>
        {index > 0 && " "}
        <span className="md:inline-block">{sentence}</span>
      </Fragment>
    ));
}
