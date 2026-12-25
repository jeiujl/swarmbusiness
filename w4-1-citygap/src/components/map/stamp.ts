/** Position of the end point among the values of each path command. */
const END = { M: [0, 1], L: [0, 1], H: [0, null], V: [null, 0], A: [5, 6] } as const;

const round = (value: number) => String(Number(value.toFixed(4)));

/** The same shape in relative commands and at another size. Reads one end point per command. */
export function relativePath(d: string, size: number): string {
  let [x, y] = [0, 0];
  return d.replace(/([MLHVA])([^MLHVAZ]*)/g, (_, command: keyof typeof END, rest: string) => {
    const values = rest
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const [atX, atY] = END[command];
    const [dx, dy] = [atX === null ? 0 : values[atX] - x, atY === null ? 0 : values[atY] - y];
    x += dx;
    y += dy;
    const shape = command.toLowerCase();
    if (command === "H") return shape + round(dx * size);
    if (command === "V") return shape + round(dy * size);
    const end = `${round(dx * size)} ${round(dy * size)}`;
    if (command !== "A") return shape + end;
    const [rx, ry, turn, large, sweep] = values;
    return `${shape}${round(rx * size)} ${round(ry * size)} ${turn} ${large} ${sweep} ${end}`;
  });
}

/**
 * One path with the same mark at every place, where a place is a move such as "M12 34". Relative
 * commands read the same everywhere, so thousands of marks come down to joining strings.
 */
export function stampPath(mark: string, places: readonly string[], size: number): string {
  if (places.length === 0) return "";
  const shape = relativePath(mark, size);
  return places.join(shape) + shape;
}
