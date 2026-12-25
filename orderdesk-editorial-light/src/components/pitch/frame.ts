import clsx from "clsx";

/** Where the notes stand: beside the app in the place of the rail, or under it on a small screen. */
export const FRAME = clsx(
  "flex min-h-0 shrink-0 flex-col bg-desk outline-none print:hidden",
  "max-lg:max-h-[46dvh] max-lg:border-t max-lg:border-line-2",
  "lg:order-first lg:w-66 lg:border-r lg:border-line lg:min-[1100px]:w-85",
);
