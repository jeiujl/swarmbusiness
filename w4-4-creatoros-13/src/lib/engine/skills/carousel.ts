import { draftId } from "../text";
import type { CarouselInput, CarouselPlan } from "../types";

// STUB: replaced by the Audit & Drafts Engine.
export function planCarousel({ brief }: CarouselInput): CarouselPlan {
  return { id: draftId("carousel", brief.topic), title: brief.topic, slides: [], caption: "", notes: [] };
}
