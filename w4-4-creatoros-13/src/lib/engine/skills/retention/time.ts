import { WORDS_PER_MINUTE } from "../../rubrics";

/** Seconds to say this many words, one decimal place. */
export const secondsFor = (words: number) => Math.round((words / WORDS_PER_MINUTE) * 600) / 10;
