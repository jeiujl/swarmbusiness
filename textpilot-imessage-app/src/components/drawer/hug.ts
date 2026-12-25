/**
 * Messages draws a bubble as wide as its longest line. CSS leaves it as wide as
 * it's allowed to be once the words wrap, so this takes in the slack. It goes
 * on the element around one bubble, as a ref.
 */
export function hug(box: HTMLElement | null) {
  const bubble = box?.querySelector<HTMLElement>(".bubble");
  if (!box || !bubble) return;

  const fit = () => {
    bubble.style.width = "";
    const words = document.createRange();
    words.selectNodeContents(bubble);
    const lines = [...words.getClientRects()];
    if (!lines.length) return;
    // It may be drawn smaller than it's laid out.
    const scale = bubble.getBoundingClientRect().width / bubble.offsetWidth;
    const longest = Math.max(...lines.map((l) => l.right)) - Math.min(...lines.map((l) => l.left));
    const { paddingLeft, paddingRight } = getComputedStyle(bubble);
    bubble.style.width = `${Math.ceil(longest / scale + parseFloat(paddingLeft) + parseFloat(paddingRight))}px`;
  };

  fit();
  let width = box.clientWidth;
  const watch = new ResizeObserver(() => {
    if (box.clientWidth === width) return;
    width = box.clientWidth;
    fit();
  });
  watch.observe(box);
  // The words change width when the font arrives. The box around them doesn't.
  let gone = false;
  void document.fonts.ready.then(() => gone || fit());
  return () => {
    gone = true;
    watch.disconnect();
  };
}
