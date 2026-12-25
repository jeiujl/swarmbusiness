/*
 * Dropping is "nearest slot": the card lands in the slot whose top edge is closest
 * to the top edge of the card in the hand. Slots are worked out as if the dragged
 * card had already left, so opening a gap never changes the answer and nothing flickers.
 */

/** Where a card could start in a column, one more than there are cards in it. */
export function slotTops(listTop: number, heights: readonly number[], gap: number): number[] {
  const tops = [listTop];
  for (const height of heights) tops.push(tops[tops.length - 1] + height + gap);
  return tops;
}

export function nearestSlot(tops: readonly number[], top: number): number {
  let best = 0;
  for (let i = 1; i < tops.length; i++) {
    if (Math.abs(tops[i] - top) < Math.abs(tops[best] - top)) best = i;
  }
  return best;
}

/**
 * How many card heights a card steps aside, -1 to 1.
 * `heldIndex` is where the dragged card started in this column, `gapIndex` where
 * it would land; either is null when that is another column.
 */
export function shiftFor(index: number, heldIndex: number | null, gapIndex: number | null): number {
  const isBelowHeld = heldIndex !== null && index > heldIndex;
  const place = isBelowHeld ? index - 1 : index;
  const isBelowGap = gapIndex !== null && place >= gapIndex;
  return Number(isBelowGap) - Number(isBelowHeld);
}
