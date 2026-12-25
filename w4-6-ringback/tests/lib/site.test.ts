import { expect, it } from "vitest";
import { siteUrl } from "@/lib/site";

it("knows where the app is published", () => {
  expect(siteUrl({ RINGBACK_PUBLIC_URL: "https://demo.example" }).href).toBe(
    "https://demo.example/",
  );
  expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "ringback.example" }).href).toBe(
    "https://ringback.example/",
  );
});

it("never breaks a build over a bad address", () => {
  for (const url of [undefined, "", "demo.example", "javascript:alert(1)"]) {
    expect(siteUrl({ RINGBACK_PUBLIC_URL: url }).href).toBe("http://localhost:3000/");
  }
});
