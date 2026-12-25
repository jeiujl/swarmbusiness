import { LEDGER } from "@/lib/data/ledger";
import { getSeed } from "@/lib/data/seed";
import type { LedgerEntry } from "@/lib/data/entry";
import type { Evaluation } from "@/lib/types";

/** The workspace as the demo opens. Commands never change it, so every test can share it. */
export const SEED = getSeed().data;

const { idByKey } = getSeed();
const keyById = new Map([...idByKey].map(([key, id]) => [id, key]));
const entryByKey = new Map(LEDGER.map((entry) => [entry.key, entry]));

function found<Value>(value: Value | undefined, name: string): Value {
  if (value === undefined) throw new Error(`The ledger has no purchase called "${name}"`);
  return value;
}

export const idOf = (key: string): string => found(idByKey.get(key), key);
export const keyOf = (id: string): string => found(keyById.get(id), id);
export const entryOf = (key: string): LedgerEntry => found(entryByKey.get(key), key);
export const evaluationOf = (key: string): Evaluation => SEED.evaluations[idOf(key)];

/** Words and marks that never appear in the product. */
export const BANNED_IN_TEXT = /[!→·—–]|powerful|seamless|smart|AI-powered|undefined|NaN| {2}/;
