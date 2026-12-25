import type { Origin } from "@/lib/sim/store";
import type { Stage } from "./stage";

/**
 * phone: inside the drawn iPhone. immersive: Messages filling a real phone.
 * dock: the small thread that follows you down the page.
 */
export type Surface = "phone" | "immersive" | "dock";

type Composer = {
  /** Where the words in it last were, padded out to the bubble they're about to become. */
  words: () => Origin | null;
  /** Moves it with the keyboard. Told how far up that is, in points. */
  lift: (points: number) => void;
};

/**
 * What the parts of one Messages screen need from each other in the middle of
 * a movement. Nothing here is ever drawn, so it stays out of React's state.
 */
export class Screen {
  app: HTMLElement | null = null;
  stage: Stage | null = null;
  private composer: Composer | null = null;

  attach(app: HTMLElement | null, stage: Stage | null) {
    this.app = app;
    this.stage = stage;
  }
  setComposer(composer: Composer | null) {
    this.composer = composer;
  }
  words() {
    return this.composer?.words() ?? null;
  }
  lift = (points: number) => this.composer?.lift(points);
}
