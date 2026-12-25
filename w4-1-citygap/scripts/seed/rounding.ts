export const toNearest = (value: number, step: number) => Math.round(value / step) * step;

/** Divides last, so the result prints as 0.17 and not as 0.17000000000000001. */
export const hundredths = (value: number) => Math.round(value * 100) / 100;
export const thousandths = (value: number) => Math.round(value * 1000) / 1000;
