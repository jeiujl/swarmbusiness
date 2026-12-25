/** Whether this person has asked for less movement. Ask when something is about to move. */
export const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
