import { Toaster } from "../ui/toast";

/** Whatever floats above every screen. AppShell mounts it once, outside the page. */
export function GlobalOverlays() {
  return (
    <>
      <Toaster />
    </>
  );
}
