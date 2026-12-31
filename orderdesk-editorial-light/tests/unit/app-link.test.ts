import { describe, expect, it } from "vitest";
import { linkCopied, publicOrigin } from "@/lib/app-link";

describe("where others reach the app", () => {
  it("is the address of the page when that is a public one, whatever the setting says", () => {
    expect(publicOrigin("https://desk.example.com", undefined)).toBe("https://desk.example.com");
    expect(publicOrigin("https://desk.example.com", "https://other.example.com")).toBe("https://desk.example.com");
    expect(publicOrigin("http://172.32.0.5", undefined)).toBe("http://172.32.0.5");
  });

  it.each([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://10.0.0.8",
    "http://172.16.4.2:3000",
    "http://192.168.1.20:3000",
    "http://desk.local",
    "http://[::1]:3000",
    "http://[fd12:3456::1]",
  ])("is not %s, so the setting counts", (here) => {
    expect(publicOrigin(here, undefined)).toBeNull();
    expect(publicOrigin(here, " https://desk.example.com/roi ")).toBe("https://desk.example.com");
  });

  it("takes no setting that would not open either", () => {
    for (const set of ["", "desk.example.com", "javascript:alert(1)", "http://localhost:3000", "https://"]) {
      expect(publicOrigin("http://localhost:3000", set)).toBeNull();
    }
  });

  it("says so when a link only opens here", () => {
    expect(linkCopied({ href: "/roi", opensElsewhere: false }, "It opens.").title).toContain("this computer only");
    expect(linkCopied({ href: "/roi", opensElsewhere: true }, "It opens.")).toEqual({ title: "Link copied", body: "It opens." });
  });
});
