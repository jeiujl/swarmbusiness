import { test as base, expect } from "@playwright/test";

interface Problems {
  /** What the browser complained about so far. */
  found: string[];
  /** For a test that opens an address that is meant to be missing. */
  allowNotFound: () => void;
}

/**
 * Every test also fails when the page logs an error, throws, asks for something that is not there,
 * or talks to another server: CityGap needs no key, and what a person imports stays in the browser.
 * Import `test` from here, not from Playwright.
 */
export const test = base.extend<{ problems: Problems }>({
  problems: [
    async ({ page, baseURL }, use) => {
      const found: string[] = [];
      let notFoundIsFine = false;
      const home = new URL(baseURL ?? "").origin;
      page.on("request", (request) => {
        const { protocol, origin } = new URL(request.url());
        if (protocol.startsWith("http") && origin !== home) {
          found.push(`request to another server: ${request.url()}`);
        }
      });
      page.on("console", (message) => {
        /* Chromium logs the status of a missing page as an error too. */
        const missing = message.text().includes("status of 404");
        if (message.type() === "error" && !(missing && notFoundIsFine)) {
          found.push(`console: ${message.text()}`);
        }
      });
      page.on("pageerror", (error) => found.push(`exception: ${error.message}`));
      page.on("response", (response) => {
        const status = response.status();
        if (status >= 400 && !(status === 404 && notFoundIsFine)) {
          found.push(`${status}: ${response.url()}`);
        }
      });
      await use({
        found,
        allowNotFound: () => {
          notFoundIsFine = true;
        },
      });
      expect(found, "The page reported problems").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
