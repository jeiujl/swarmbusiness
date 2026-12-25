import { box, dot, down, type Pen } from "./pen";

/** TextPilot's mark: a horizon seen through a round window. Matches PilotMark. */
export function pilotMark(pen: Pen, size: number) {
  pen.at({ scale: size / 60 }, () => {
    pen.fill("M0 30A30 30 0 0 1 60 30V30.5H0Z", down("#7ed3ff", "#2aa2ff", 0, 30.5));
    pen.fill("M0 30H60A30 30 0 0 1 0 30Z", down("#0a74f0", "#0757c4", 30, 60));
    pen.fill(`${box(11, 28, 13.5, 4, 2)}${box(35.5, 28, 13.5, 4, 2)}${dot(30, 30, 2.7)}`, "#ffffff");
  });
}
