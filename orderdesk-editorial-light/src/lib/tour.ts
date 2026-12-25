/**
 * Places pitch mode can point at. Whoever builds the element puts
 * data-tour={TOUR.approve} on it; pitch mode finds it by that attribute.
 */
export const TOUR = {
  /** The paste-or-drop area on the empty workbench. */
  intake: "intake",
  /** The five live samples. */
  samples: "samples",
  /** The contractor's document, left side of the workbench. */
  source: "source",
  /** The five-stage progress strip. */
  stages: "stages",
  /** The table of matched lines. */
  lines: "lines",
  /** The first stand-in offer on the order, when there is one. */
  substitute: "substitute",
  /** The first below-floor alert on the order, when there is one. */
  marginAlert: "margin-alert",
  /** The approve button. */
  approve: "approve",
  /** The export buttons on a quote. */
  exports: "exports",
  /** The triage summary on the inbox. */
  triage: "triage",
  /** The headline result on the ROI page. */
  roiResult: "roi-result",
  /** The inputs on the ROI calculator. */
  roiInputs: "roi-inputs",
  /** The list of production connections. */
  connections: "connections",
} as const;

export type TourStop = (typeof TOUR)[keyof typeof TOUR];
