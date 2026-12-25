// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { closeRequest, openRequest } from "@/components/request/open-request";
import { RequestDrawer } from "@/components/request/request-drawer";
import { RequestLink } from "@/components/request/request-link";
import { RequestList } from "@/components/request/request-list";
import { ledgerRows } from "@/lib/analytics";
import { setUrlParams, useUrlParam } from "@/lib/url-state";
import { SEED, startEachTestFresh, state } from "../store/support";
import "../ui/support";

const route = vi.hoisted(() => ({ pathname: "/vendors" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

startEachTestFresh();

beforeEach(() => {
  route.pathname = "/vendors";
  window.history.pushState(null, "", "/vendors?vendor=uline");
});

const search = () => window.location.search;
const change = (action: () => void) => act(async () => action());
const [first, second] = ledgerRows(SEED).slice(-2);

describe("setUrlParams", () => {
  function Vendor() {
    return <output>{useUrlParam("vendor") ?? "none"}</output>;
  }

  it("changes one parameter, keeps the others and tells whoever reads them", async () => {
    render(<Vendor />);
    expect(screen.getByRole("status")).toHaveTextContent("uline");
    await change(() => setUrlParams({ q: "ice melt", vendor: "staples" }, { how: "replace" }));
    expect(search()).toBe("?vendor=staples&q=ice+melt");
    expect(screen.getByRole("status")).toHaveTextContent("staples");
    await change(() => setUrlParams({ vendor: null, q: "" }, { how: "replace" }));
    expect(search()).toBe("");
    expect(screen.getByRole("status")).toHaveTextContent("none");
  });

  it("adds a step to go back to only when asked, and never for no change", async () => {
    const before = window.history.length;
    await change(() => setUrlParams({ vendor: "uline" }, { how: "push" }));
    await change(() => setUrlParams({ q: "salt" }, { how: "replace" }));
    expect(window.history.length).toBe(before);
    await change(() => setUrlParams({ vendor: "staples" }, { how: "push" }));
    expect(window.history.length).toBe(before + 1);
  });
});

describe("opening a request", () => {
  it("shows it over the page and keeps the page's own selection", async () => {
    render(<RequestDrawer />);
    await change(() => openRequest(first.request.id));
    expect(search()).toBe(`?vendor=uline&request=${first.request.id}`);
    expect(screen.getByRole("dialog", { name: first.request.item })).toHaveAttribute("open");
  });

  it("closes in one step after following another request from inside", async () => {
    await change(() => openRequest(first.request.id));
    await change(() => openRequest(second.request.id));
    await change(closeRequest);
    await waitFor(() => expect(search()).toBe("?vendor=uline"));
  });

  it("closes a request that the address named from the start, even after following another", async () => {
    window.history.pushState(null, "", `/vendors?request=${first.request.id}`);
    await change(() => openRequest(second.request.id));
    await change(closeRequest);
    expect(search()).toBe("");
  });

  it("goes back to the request before with Back", async () => {
    await change(() => openRequest(first.request.id));
    await change(() => openRequest(second.request.id));
    await change(() => window.history.back());
    await waitFor(() => expect(search()).toContain(first.request.id));
  });

  it("stays out of the review queue, which has its own pane", () => {
    route.pathname = "/queue";
    window.history.pushState(null, "", `/queue?request=${first.request.id}`);
    render(<RequestDrawer />);
    expect(screen.queryByRole("dialog", { hidden: false })).not.toBeInTheDocument();
  });
});

describe("a link to a request", () => {
  it("opens in place, and leaves a click with a modifier key to the browser", async () => {
    const user = userEvent.setup();
    render(<RequestLink requestId={first.request.id}>{first.request.item}</RequestLink>);
    const link = screen.getByRole("link", { name: first.request.item });
    expect(link).toHaveAttribute("href", `?request=${first.request.id}`);

    const leftAlone = vi.fn((event: Event) => event.preventDefault());
    window.addEventListener("click", leftAlone, { once: true });
    await user.keyboard("{Control>}");
    await user.click(link);
    await user.keyboard("{/Control}");
    expect(leftAlone).toHaveBeenCalledOnce();
    expect(search()).toBe("?vendor=uline");

    await user.click(link);
    expect(search()).toBe(`?vendor=uline&request=${first.request.id}`);
  });
});

describe("RequestList", () => {
  const rows = ledgerRows(SEED).toReversed();

  it("shows the first few and then all of them", async () => {
    render(<RequestList label="Recent requests" rows={rows.slice(0, 12)} names="vendor" limit={5} />);
    const table = screen.getByRole("table", { name: "Recent requests" });
    expect(within(table).getAllByRole("row")).toHaveLength(6);
    await userEvent.click(screen.getByRole("button", { name: "Show all 12" }));
    expect(within(table).getAllByRole("row")).toHaveLength(13);
    expect(screen.queryByRole("button", { name: /Show all/ })).not.toBeInTheDocument();
  });

  it("opens a request from anywhere on its row", async () => {
    render(<RequestList label="Recent requests" rows={rows.slice(0, 3)} names="agent" />);
    await userEvent.click(within(screen.getAllByRole("row")[2]).getAllByText(/^\$/)[0]);
    expect(search()).toContain(rows[1].request.id);
  });

  it("says who decided once a person has, and why it was stopped until then", async () => {
    const waiting = rows.find((row) => row.outcome === "waiting")!;
    const list = () => (
      <RequestList label="Requests" names="agent" rows={ledgerRows(state().data).filter((row) => row.request.id === waiting.request.id)} />
    );
    const { rerender } = render(list());
    expect(screen.getAllByText(waiting.evaluation.headline)).not.toHaveLength(0);
    await change(() => state().deny(waiting.request.id, "Not needed this month."));
    rerender(list());
    expect(screen.getAllByText("Denied by Marisol Vega")).not.toHaveLength(0);
  });
});
