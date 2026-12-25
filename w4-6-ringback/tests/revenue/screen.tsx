import { act, render } from "@testing-library/react";
import type { ComponentType } from "react";
import { vi } from "vitest";

/** The month these tests read ends on this Friday, whatever the computer's calendar says. */
export const TODAY = "2026-12-25";

const listeners = new Set<() => void>();

/** Stands in for the router: `useSearchParams` follows the address, as it does in the app. */
export async function mockNavigation() {
  const { useMemo, useSyncExternalStore } = await import("react");
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return {
    useSearchParams: () => {
      const search = useSyncExternalStore(subscribe, () => window.location.search);
      return useMemo(() => new URLSearchParams(search), [search]);
    },
  };
}

/** Opens a screen at an address. The router is told about every later change to it. */
export function openScreen(Screen: ComponentType, address: string) {
  window.history.replaceState(null, "", address);
  const replaceState = window.history.replaceState.bind(window.history);
  vi.spyOn(window.history, "replaceState").mockImplementation((...change) => {
    replaceState(...change);
    act(() => listeners.forEach((listener) => listener()));
  });
  return render(<Screen />);
}
