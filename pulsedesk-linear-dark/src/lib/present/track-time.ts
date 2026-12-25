/** Arithmetic on a list of timed beats. Positions are ms from the top. */

interface Timed {
  seconds: number;
}

export function trackLength(beats: readonly Timed[]): number {
  return beatStart(beats, beats.length);
}

export function beatStart(beats: readonly Timed[], index: number): number {
  return beats.slice(0, index).reduce((total, beat) => total + beat.seconds * 1000, 0);
}

/** The beat being read out at `positionMs`. Past the end it stays on the last one. */
export function beatAt(beats: readonly Timed[], positionMs: number): number {
  let end = 0;
  for (let index = 0; index < beats.length; index++) {
    end += beats[index].seconds * 1000;
    if (positionMs < end) return index;
  }
  return beats.length - 1;
}
