import { readFileSync } from "node:fs";
import path from "node:path";
import { extractText } from "unpdf";
import { describe, expect, it } from "vitest";
import { CATALOG } from "@/data/catalog";
import { CATEGORIES, TIERS } from "@/data/categories";
import { PERSON_BY_ID } from "@/data/company";
import { CUSTOMERS } from "@/data/customers";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { RFQS } from "@/data/rfqs";
import { marginPct, priceForMargin } from "@/lib/pricing";
import type { Attrs, Customer, Rfq, Sku } from "@/lib/types";

/**
 * The demo's world has to hold together: numbers that exist, prices that make
 * sense, answers that point at the words they came from. Each check returns the
 * names of whatever breaks it, so a failure says where to look.
 */

const SKU = new Map(CATALOG.map((sku) => [sku.id, sku]));
const ACCOUNT = new Map(CUSTOMERS.map((customer) => [customer.id, customer]));

const onHand = (sku: Sku) => Object.values(sku.stock).reduce((sum, n) => sum + n, 0);
const broken = (test: (sku: Sku) => boolean) => CATALOG.filter((sku) => !test(sku)).map((sku) => sku.id);
const repeated = (values: string[]) => values.filter((value, index) => values.indexOf(value) !== index);
const tally = (values: string[]) =>
  values.reduce<Record<string, number>>((all, value) => ({ ...all, [value]: (all[value] ?? 0) + 1 }), {});

describe("catalog", () => {
  it("has 750 items and leaves no category thin", () => {
    expect(CATALOG).toHaveLength(750);
    const sizes = tally(CATALOG.map((sku) => sku.category));
    expect(CATEGORIES.filter((category) => (sizes[category.id] ?? 0) < 14)).toEqual([]);
  });

  it("gives every item its own id and part number", () => {
    expect(repeated(CATALOG.map((sku) => sku.id))).toEqual([]);
    expect(repeated(CATALOG.map((sku) => sku.mpn.toUpperCase()))).toEqual([]);
    expect(broken((sku) => /^[A-Z]{3}-\S+$/.test(sku.id))).toEqual([]);
  });

  it("describes items the way an ERP does", () => {
    expect(broken((sku) => /^[\x20-\x7e]+$/.test(sku.description))).toEqual([]);
    expect(broken((sku) => sku.description === sku.description.toUpperCase())).toEqual([]);
    expect(broken((sku) => sku.kind === sku.kind.toLowerCase())).toEqual([]);
  });

  const FRACTION = String.raw`(?:\d+-)?\d+(?:/\d+)?`;
  const FORMS: Partial<Record<keyof Attrs, RegExp>> = {
    poles: /^[123]$/,
    phase: /^[13]$/,
    gang: /^[1-9]$/,
    volts: /^\d+(?:\/\d+)*$/,
    coil: /^\d+(?:\/\d+)?$/,
    mfd: /^(?:\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?|\d+-\d+)$/,
    hp: new RegExp(`^${FRACTION}$`),
    awg: /^\d+(?:\/0)?$/,
    cable: /^\d+\/\d+$/,
    stranding: /^(?:solid|stranded)$/,
    size: new RegExp(`^${FRACTION}$`),
    dims: new RegExp(`^${FRACTION}(?:x${FRACTION}){1,2}$`),
    color: /^[a-z]+$/,
    refrigerant: /^R-\d+[A-Za-z]*$/,
    shape: /^(?:round|oval)$/,
    family: /^[A-Z0-9-]+$/,
    code: /^[A-Z0-9][A-Z0-9./-]*$/,
  };

  it("writes attributes in the forms the engine compares", () => {
    const odd = CATALOG.flatMap((sku) =>
      Object.entries(sku.attrs)
        .filter(([name, value]) => {
          const form = FORMS[name as keyof Attrs];
          return form ? !form.test(String(value)) : value === "" || Number(value) <= 0;
        })
        .map(([name, value]) => `${sku.id} ${name} ${value}`),
    );
    expect(odd).toEqual([]);
  });

  it("sells above cost to every tier, and lists above the counter price", () => {
    const price = (sku: Sku, tier: Customer["tier"]) =>
      priceForMargin(sku.cost, DEFAULT_MARGIN_RULES[sku.category].target[tier]);
    expect(broken((sku) => TIERS.every((tier) => price(sku, tier) > sku.cost))).toEqual([]);
    expect(broken((sku) => sku.list > price(sku, "counter"))).toEqual([]);
  });

  it("keeps stock whole and lead times real", () => {
    expect(broken((sku) => Object.values(sku.stock).every((n) => Number.isInteger(n) && n >= 0))).toEqual([]);
    expect(broken((sku) => sku.leadDays >= 1 && sku.leadDays <= 90)).toEqual([]);
    const out = broken((sku) => Object.values(sku.stock).some((n) => n > 0)).length;
    expect(out / CATALOG.length).toBeGreaterThan(0.06);
    expect(out / CATALOG.length).toBeLessThan(0.1);
  });

  it("says how much is in a pack when it is sold by the pack", () => {
    expect(broken((sku) => !sku.pack || (sku.pack.qty > 1 && sku.pack.label.includes(String(sku.pack.qty))))).toEqual([]);
    expect(broken((sku) => sku.pack !== undefined || !["RL", "BX", "CS", "PK", "BG"].includes(sku.uom))).toEqual([]);
  });

  it("asks for an EPA 608 card on every cylinder of refrigerant", () => {
    expect(broken((sku) => sku.uom !== "CYL" || sku.compliance === "epa-608")).toEqual([]);
  });

  it("never points one other maker's number at two items", () => {
    const numbers = CATALOG.flatMap((sku) => sku.replaces.map((cross) => `${cross.brand} ${cross.mpn}`));
    expect(repeated(numbers)).toEqual([]);
    expect(broken((sku) => sku.replaces.every((cross) => cross.mpn !== sku.mpn))).toEqual([]);
  });
});

describe("substitutes", () => {
  const links = CATALOG.flatMap((sku) => sku.subs.map((link) => ({ from: sku, link, to: SKU.get(link.skuId) })));
  const name = ({ from, link }: (typeof links)[number]) => `${from.id} -> ${link.skuId}`;
  const wrong = (test: (from: Sku, to: Sku) => boolean) =>
    links.filter(({ from, to }) => to && !test(from, to)).map(name);
  /** The highest voltage an item is good for. */
  const volts = (sku: Sku) => Math.max(0, ...(sku.attrs.volts ?? "").split("/").map(Number));

  it("are other items we stock, each with a reason", () => {
    expect(links.length).toBeGreaterThan(150);
    expect(links.filter(({ from, to }) => !to || to === from).map(name)).toEqual([]);
    expect(links.filter(({ link }) => !/^[A-Z0-9].{15,}\.$/.test(link.note)).map(name)).toEqual([]);
    expect(repeated(links.map(name))).toEqual([]);
  });

  it("never cross a breaker family or change what the breaker protects", () => {
    const breaker = (sku: Sku) => sku.category === "breakers";
    expect(wrong((from, to) => !breaker(from) || from.attrs.family === to.attrs.family)).toEqual([]);
    expect(wrong((from, to) => !breaker(from) || from.attrs.amps === to.attrs.amps)).toEqual([]);
    expect(wrong((from, to) => !breaker(from) || from.attrs.poles === to.attrs.poles)).toEqual([]);
    expect(wrong((from, to) => from.category !== "fuses" || from.attrs.amps === to.attrs.amps)).toEqual([]);
  });

  it("never lower a rating", () => {
    expect(wrong((from, to) => (to.attrs.poles ?? 9) >= (from.attrs.poles ?? 0))).toEqual([]);
    expect(wrong((from, to) => (to.attrs.amps ?? Infinity) >= (from.attrs.amps ?? 0))).toEqual([]);
    expect(wrong((from, to) => !from.attrs.volts || !to.attrs.volts || volts(to) >= volts(from))).toEqual([]);
    expect(wrong((from, to) => (to.attrs.merv ?? Infinity) >= (from.attrs.merv ?? 0))).toEqual([]);
  });

  it("never change the coil, the capacitance or the gas", () => {
    for (const attribute of ["coil", "mfd", "refrigerant"] as const) {
      expect(
        wrong((from, to) => !from.attrs[attribute] || !to.attrs[attribute] || from.attrs[attribute] === to.attrs[attribute]),
      ).toEqual([]);
    }
  });
});

describe("accounts", () => {
  it("cover every tier and branch, with nobody listed twice", () => {
    expect(CUSTOMERS).toHaveLength(26);
    expect(repeated(CUSTOMERS.flatMap((c) => [c.id, c.name, ...c.domains]))).toEqual([]);
    expect(new Set(CUSTOMERS.map((c) => c.tier)).size).toBe(4);
    expect(new Set(CUSTOMERS.map((c) => c.branch)).size).toBe(3);
  });

  it("carry the holds and rules the demo needs", () => {
    const flags = tally(CUSTOMERS.flatMap((c) => (c.flags ?? []).map((flag) => flag.kind)));
    expect(flags).toEqual({ "credit-hold": 2, "po-required": 3, "ship-complete": 2 });
  });

  it("remember prices for items that exist, some of them gone stale", () => {
    const paid = CUSTOMERS.flatMap((customer) =>
      Object.entries(customer.lastPaid).map(([id, last]) => ({ customer, id, last, sku: SKU.get(id) })),
    );
    expect(paid.filter((p) => !p.sku).map((p) => `${p.customer.name} ${p.id}`)).toEqual([]);
    expect(CUSTOMERS.filter((c) => Object.keys(c.lastPaid).length < 5).map((c) => c.name)).toEqual([]);
    const stale = paid.filter(
      ({ customer, last, sku }) =>
        sku && marginPct(last.price, sku.cost) < DEFAULT_MARGIN_RULES[sku.category].floor[customer.tier],
    );
    expect(stale.length).toBeGreaterThanOrEqual(12);
    expect(stale.filter((p) => p.last.daysAgo < 90).map((p) => `${p.customer.name} ${p.id}`)).toEqual([]);
  });
});

describe("requests", () => {
  const older = RFQS.filter((rfq) => rfq.daysAgo > 1);
  const asks = RFQS.flatMap((rfq) => (rfq.asks ?? []).map((ask) => ({ rfq, ask })));
  const floorOf = (rfq: Rfq, sku: Sku) => {
    const tier = ACCOUNT.get(rfq.customerId ?? "")?.tier ?? "counter";
    return DEFAULT_MARGIN_RULES[sku.category].floor[tier];
  };

  it("are 54, newest first, by mail, paper and phone", () => {
    expect(RFQS).toHaveLength(54);
    expect(repeated(RFQS.map((rfq) => rfq.id))).toEqual([]);
    const when = RFQS.map((rfq) => rfq.daysAgo * 1440 - Number(rfq.time.slice(0, 2)) * 60 - Number(rfq.time.slice(3)));
    expect(when).toEqual([...when].sort((a, b) => a - b));
    expect(tally(RFQS.map((rfq) => rfq.channel))).toEqual({ email: 27, pdf: 16, text: 11 });
    expect(tally(RFQS.flatMap((rfq) => rfq.attachment?.kind ?? []))).toEqual({ scan: 6, digital: 10 });
  });

  it("offer five samples of today, numbered 1 to 5, short enough for one screen", () => {
    const samples = RFQS.filter((rfq) => rfq.sample).sort((a, b) => a.sample!.order - b.sample!.order);
    expect(samples.map((rfq) => rfq.sample!.order)).toEqual([1, 2, 3, 4, 5]);
    expect(samples.every((rfq) => rfq.daysAgo === 0)).toBe(true);
    expect(samples.filter(({ expected: { lines } }) => lines.length < 5 || lines.length > 9)).toEqual([]);
  });

  it("have been answered when they are older than yesterday", () => {
    expect(older.filter((rfq) => !rfq.quoted).map((rfq) => rfq.id)).toEqual([]);
    const quoted = RFQS.flatMap((rfq) => rfq.quoted ?? []);
    const outcomes = tally(quoted.map((quote) => quote.outcome ?? "open"));
    expect(outcomes.won / quoted.length).toBeCloseTo(0.6, 1);
    expect(outcomes.lost / quoted.length).toBeCloseTo(0.22, 1);
    expect(quoted.filter((quote) => (quote.outcome === "lost") !== Boolean(quote.lostReason))).toEqual([]);
  });

  it("quote the sender's own words in every answer, in order", () => {
    const lost = RFQS.flatMap((rfq) => {
      let from = 0;
      return rfq.expected.lines.flatMap(({ text }) => {
        const at = rfq.body.indexOf(text, from);
        from = at < 0 ? from : at + text.length;
        return at < 0 ? [`${rfq.id}: ${text}`] : [];
      });
    });
    expect(lost).toEqual([]);
  });

  it("answer with items that exist and quantities that can be sold", () => {
    const lines = RFQS.flatMap((rfq) => rfq.expected.lines.map((line) => ({ id: rfq.id, line })));
    const named = lines.flatMap(({ id, line }) => [line.skuId, ...(line.alsoAcceptable ?? [])].map((sku) => ({ id, sku })));
    expect(named.filter(({ sku }) => sku && !SKU.has(sku))).toEqual([]);
    expect(lines.filter(({ line }) => !Number.isInteger(line.qty) || line.qty < 1)).toEqual([]);
    expect(lines.filter(({ line }) => !line.skuId && !line.traits?.some((t) => t === "not-carried" || t === "ambiguous"))).toEqual([]);
  });

  it("mark the lines a branch cannot fill off its own shelf, and only those", () => {
    const wrong = RFQS.flatMap((rfq) => {
      const branch = ACCOUNT.get(rfq.customerId ?? "")?.branch ?? PERSON_BY_ID[rfq.owner].branch;
      return rfq.expected.lines.flatMap(({ text, skuId, qty, traits = [] }) => {
        const sku = SKU.get(skuId ?? "");
        return sku && sku.stock[branch] < qty !== traits.includes("short-stock") ? [`${rfq.id}: ${text}`] : [];
      });
    });
    expect(wrong).toEqual([]);
  });

  it("give the reports of the last 30 days their stories", () => {
    const month = RFQS.filter((rfq) => rfq.quoted && rfq.daysAgo <= 30);
    const ranOut = month.flatMap(({ quoted, expected }) =>
      expected.lines.flatMap(({ skuId, qty }) => {
        const sku = SKU.get(skuId ?? "");
        if (!sku || onHand(sku) >= qty) return [];
        return [{ id: sku.id, won: quoted?.outcome === "won", saved: sku.subs.some((sub) => onHand(SKU.get(sub.skuId)!) >= qty) }];
      }),
    );
    expect(ranOut.filter(({ won, saved }) => won && saved).length, "orders kept with a substitute").toBeGreaterThanOrEqual(6);
    expect(ranOut.filter(({ won, saved }) => !won && !saved).length, "orders lost for want of stock").toBeGreaterThanOrEqual(3);
    expect(repeated(ranOut.map(({ id }) => id)), "short more than once").toContain("SQD-HOM120GFI");
    const dampers = month.filter(({ expected }) => expected.lines.some(({ skuId, text }) => !skuId && text.includes("FD-150")));
    expect(dampers.map(({ customerId }) => customerId), "asked for twice, not carried").toEqual(["C-1088", "C-1088"]);
    const boughtIn = dampers.filter(({ expected }) => expected.lines.some(({ sourced }) => sourced));
    expect(boughtIn.map(({ quoted }) => quoted?.outcome), "bought in the second time").toEqual(["won"]);
  });

  it("include three messages that ask for nothing", () => {
    expect(RFQS.filter((rfq) => rfq.expected.lines.length === 0).map((rfq) => rfq.id)).toHaveLength(3);
  });

  it("ask Dale only about prices that are under the floor", () => {
    expect(asks).toHaveLength(9);
    expect(tally(asks.map(({ ask }) => (ask.answer ? (ask.answer.approved ? "yes" : "no") : "waiting")))).toEqual({
      waiting: 3,
      yes: 4,
      no: 2,
    });
    const fine = asks.filter(({ rfq, ask }) => {
      const line = rfq.expected.lines.find((each) => each.text === ask.text);
      const sku = SKU.get(line?.skuId ?? "");
      return !sku || line?.requestedPrice !== ask.price || marginPct(ask.price, sku.cost) >= floorOf(rfq, sku);
    });
    expect(fine.map(({ rfq }) => rfq.id)).toEqual([]);
    expect(asks.filter(({ ask }) => ask.answer?.approved === false && !ask.answer.note)).toEqual([]);
  });

  it("come from someone on the account, when there is one", () => {
    const strangers = RFQS.filter((rfq) => {
      const account = ACCOUNT.get(rfq.customerId ?? "");
      return account && !account.contacts.some((contact) => contact.email === rfq.from.email);
    });
    expect(strangers.map((rfq) => rfq.id)).toEqual([]);
  });
});

describe("made-up people", () => {
  const everything = JSON.stringify([CUSTOMERS, RFQS]);

  it("have addresses and phone numbers that reach nobody", () => {
    const emails = everything.match(/[\w.+-]+@[\w.-]+\w/g) ?? [];
    expect(emails.length).toBeGreaterThan(50);
    expect(emails.filter((email) => !email.endsWith(".example"))).toEqual([]);
    const phones = everything.match(/\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/g) ?? [];
    expect(phones.length).toBeGreaterThan(50);
    expect(phones.filter((phone) => !/^\d{3}-555-01\d\d$/.test(phone))).toEqual([]);
  });
});

describe("sample PDFs", () => {
  const words = (text: string) => text.replace(/\s+/g, " ").trim();
  const paper = RFQS.flatMap((rfq) => (rfq.attachment ? [{ rfq, filename: rfq.attachment.filename }] : []));

  // When this fails after a change to a request, run `npm run samples`.
  it("exist, stay small, and say what the request says", async () => {
    expect(repeated(paper.map(({ filename }) => filename))).toEqual([]);
    for (const { rfq, filename } of paper) {
      const file = readFileSync(path.join(process.cwd(), "public/rfqs", filename));
      expect(file.length, filename).toBeLessThan(60_000);
      const { text } = await extractText(new Uint8Array(file), { mergePages: true });
      expect(words(text), filename).toBe(words(rfq.body));
    }
  });
});
