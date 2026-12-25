import { Display } from "@/components/ui/display";

/** Placeholder. Owned by the editorial build. */
export function Hero() {
  return (
    <section className="page pt-28 pb-24">
      <Display as="h1" size={1} lines={["We sell the work,", "not the tool."]} immediate />
    </section>
  );
}
