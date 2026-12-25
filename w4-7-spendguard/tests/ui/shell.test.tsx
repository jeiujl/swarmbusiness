// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PANELS_KEY, PANELS_SCRIPT } from "@/components/shell/panels-script";
import { ShellFrame, type ShellFrameProps } from "@/components/shell/shell-frame";
import type { Person } from "@/lib/types";
import "./support";

const route = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

const REVIEWERS: readonly Person[] = [
  { id: "first", name: "Rosalind Achterberg", title: "Controller" },
  { id: "second", name: "Emeka Drosselmeyer", title: "VP Finance" },
];

function renderShell(props: Partial<ShellFrameProps> = {}) {
  const onSwitchReviewer = vi.fn();
  const onReset = vi.fn();
  render(
    <ShellFrame
      tenant="Marrowby Freight"
      zoneLabel="ET"
      clock="2026-12-17T11:25:00-05:00"
      opensAt="2026-12-17T10:40:00-05:00"
      waitingCount={3}
      reviewers={REVIEWERS}
      reviewer={REVIEWERS[0]}
      onSwitchReviewer={onSwitchReviewer}
      onReset={onReset}
      {...props}
    >
      <h1>Live requests</h1>
    </ShellFrame>,
  );
  return { onSwitchReviewer, onReset };
}

/** jsdom has no layout, so both navigations are there: the rail first, then the phone's tabs. */
const rail = () => screen.getAllByRole("navigation", { name: "Main" })[0];
const tabs = () => screen.getAllByRole("navigation", { name: "Main" })[1];

beforeEach(() => {
  route.pathname = "/";
  localStorage.clear();
  delete document.documentElement.dataset.panels;
});
afterEach(() => {
  delete document.documentElement.dataset.panels;
});

describe("ShellFrame", () => {
  it("always says that the data is simulated, in the agreed words", () => {
    renderShell();
    expect(screen.getByText("Simulated demo data — no real payments.")).toBeInTheDocument();
  });

  it("shows the demo's own time", () => {
    renderShell();
    expect(within(screen.getByRole("banner")).getByText("Thu, Dec 17, 11:25 AM ET")).toBeInTheDocument();
  });

  it("starts with a way past the navigation", async () => {
    renderShell();
    await userEvent.tab();
    const skip = screen.getByRole("link", { name: "Skip to content" });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute("href", `#${screen.getByRole("main").id}`);
  });
});

describe("navigation", () => {
  const current = (nav: HTMLElement) =>
    within(nav)
      .queryAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.getAttribute("href"));

  it("reaches all seven pages", () => {
    renderShell();
    const links = within(rail()).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/", "/queue", "/policies", "/agents", "/vendors", "/audit", "/reports",
    ]);
  });

  it.each([
    ["/", "/"],
    ["/queue", "/queue"],
    ["/queue/REQ-1204", "/queue"],
  ])("on %s marks %s and nothing else", (pathname, href) => {
    route.pathname = pathname;
    renderShell();
    expect(current(rail())).toEqual([href]);
    expect(current(tabs())).toEqual([href]);
  });

  it("marks nothing on a page that does not exist", () => {
    route.pathname = "/queues";
    renderShell();
    expect(current(rail())).toEqual([]);
  });

  it("counts what waits for a person, and says nothing at zero", () => {
    renderShell();
    expect(within(rail()).getByRole("link", { name: "Review 3 waiting" })).toBeInTheDocument();
  });

  it("leaves the count out when nothing waits", () => {
    renderShell({ waitingCount: 0 });
    expect(within(rail()).getByRole("link", { name: "Review" })).toBeInTheDocument();
  });

  it("has every page in the phone's menu, and closes it when one is chosen", async () => {
    renderShell();
    await userEvent.click(within(tabs()).getByRole("button", { name: "More" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });
    const pages = within(menu).getByRole("navigation", { name: "All pages" });
    expect(within(pages).getAllByRole("link")).toHaveLength(7);
    const vendors = within(pages).getByRole("link", { name: "Vendors" });
    // jsdom cannot navigate, and says so on the console.
    vendors.addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(vendors);
    expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument();
  });
});

describe("reviewer switcher", () => {
  it("names who is signed in, and switches to someone else", async () => {
    const { onSwitchReviewer } = renderShell();
    await userEvent.click(screen.getByRole("button", { name: /^Signed in as Rosalind Achterberg/ }));
    expect(screen.getByRole("menuitemradio", { name: /Rosalind Achterberg/, checked: true })).toHaveFocus();
    await userEvent.click(screen.getByRole("menuitemradio", { name: /Emeka Drosselmeyer/ }));
    expect(onSwitchReviewer).toHaveBeenCalledExactlyOnceWith("second");
  });

  it("is in the phone's menu too", async () => {
    const { onSwitchReviewer } = renderShell();
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Menu" })).getByRole("radio", { name: /Emeka/ }));
    expect(onSwitchReviewer).toHaveBeenCalledExactlyOnceWith("second");
  });
});

describe("Reset demo", () => {
  it("asks first, and says what will be lost and where the clock goes", async () => {
    const { onReset } = renderShell();
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Reset demo" }));
    const question = screen.getByRole("dialog", { name: "Reset the demo?" });
    expect(question).toHaveTextContent("The clock goes back to Thu, Dec 17, 10:40 AM ET.");
    await userEvent.click(within(question).getByRole("button", { name: "Keep going" }));
    expect(onReset).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("resets once confirmed", async () => {
    const { onReset } = renderShell();
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Reset demo" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reset demo" }));
    expect(onReset).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("panels", () => {
  it("switches the surface data sits on, and remembers it", async () => {
    renderShell();
    const control = within(screen.getByRole("banner")).getByRole("switch", { name: "Light panels" });
    expect(control).not.toBeChecked();
    await userEvent.click(control);
    expect(control).toBeChecked();
    expect(document.documentElement.dataset.panels).toBe("light");
    expect(localStorage.getItem(PANELS_KEY)).toBe("light");
    await userEvent.click(control);
    expect(document.documentElement.dataset.panels).toBe("graphite");
  });

  it("applies the remembered surface before the page draws", () => {
    const beforePaint = new Function(PANELS_SCRIPT);
    beforePaint();
    expect(document.documentElement.dataset.panels).toBeUndefined();
    localStorage.setItem(PANELS_KEY, "light");
    beforePaint();
    expect(document.documentElement.dataset.panels).toBe("light");
  });
});
