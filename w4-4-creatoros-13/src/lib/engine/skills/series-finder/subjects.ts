import { NICHES } from "../../lexicons/niches";
import { BODY_SUBJECTS } from "./subjects-body";
import { HOME_SUBJECTS } from "./subjects-home";
import { LIFE_SUBJECTS } from "./subjects-life";
import { WORK_SUBJECTS } from "./subjects-work";

/**
 * What there is to make episodes about, for every niche in the lexicon. At least
 * eight of each, separated by bars. None of them say how anything turns out,
 * because the creator hasn't filmed it yet, and none carry a number nobody counted.
 */
export interface SubjectList {
  /** What people believe or are promised: "You can't freeze cooked rice", "The app that writes your invoices". */
  claims: string;
  /** Something to do on camera tomorrow with what's already there: "A bag of frozen peas". */
  jobs: string;
  /** What goes wrong, as a sentence that works after "when" and "why": "rice sticks to the pan". */
  snags: string;
}

export type SubjectKind = keyof SubjectList;
export type Subjects = Readonly<Record<SubjectKind, readonly string[]>>;

const ALL: Readonly<Record<string, SubjectList>> = { ...WORK_SUBJECTS, ...BODY_SUBJECTS, ...HOME_SUBJECTS, ...LIFE_SUBJECTS };

const split = (text: string) => text.split("|").map((item) => item.trim());

/** Looks a label up directly, then as an angle of a bigger niche: "sourdough" is baking. */
export function subjectsFor(label: string): Subjects | null {
  const parent = NICHES.find((niche) => niche.angles.some((angle) => angle.label === label))?.label;
  const found = ALL[label] ?? (parent ? ALL[parent] : undefined);
  return found ? { claims: split(found.claims), jobs: split(found.jobs), snags: split(found.snags) } : null;
}
