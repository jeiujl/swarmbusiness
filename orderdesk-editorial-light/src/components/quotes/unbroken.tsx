/** Longer than this it has to break somewhere on a phone. */
const LONGEST = 16;

/** Our words with every number in one piece: a line never ends in the middle of "Q-10432". */
export const Unbroken = ({ children }: { children: string }) =>
  children.split(/(\S+-\d\S*)/).map((part, i) =>
    i % 2 === 1 && part.length <= LONGEST ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
