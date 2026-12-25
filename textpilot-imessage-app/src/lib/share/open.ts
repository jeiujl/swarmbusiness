import { sim } from "@/lib/sim/store";

/** Take the visitor to the share studio, from wherever the thread happens to be. */
export function goToShare() {
  sim().setImmersive(false);
  sim().setDock(false);
  sim().setDrawer(false);
  const target = document.getElementById("share");
  if (!target) {
    location.assign("/#share");
    return;
  }
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Wait a frame, so closing full-screen Messages has given the page its scroll back.
  requestAnimationFrame(() => target.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }));
}
