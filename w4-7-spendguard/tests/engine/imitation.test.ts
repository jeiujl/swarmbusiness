import { describe, expect, it } from "vitest";
import { imitates } from "@/lib/engine/imitation";

/** Pairs a careless reader would take for the same company. */
const IMITATIONS: [string, string][] = [
  ["Notlon", "Notion"],
  ["Data-dog", "Datadog"],
  ["Data Dog", "Datadog"],
  ["Datadogg", "Datadog"],
  ["0penAI", "OpenAI"],
  ["Open Al", "OpenAI"],
  ["OpenAI, Inc.", "OpenAI"],
  ["G1tHub", "GitHub"],
  ["Gihub", "GitHub"],
  ["Gihtub", "GitHub"],
  ["Githhub", "GitHub"],
  ["Mlcrosoft", "Microsoft"],
  ["Micosoft", "Microsoft"],
  ["Microsaft", "Microsoft"],
  ["Rnicrosoft", "Microsoft"],
  ["Z00m", "Zoom"],
  ["Zooom", "Zoom"],
  ["S1ack", "Slack"],
  ["Slаck", "Slack"], // the "а" is Cyrillic
  ["Slàck", "Slack"],
  ["Dropbx", "Dropbox"],
  ["Cloudfiare", "Cloudflare"],
  ["Salesfarce", "Salesforce"],
  ["Figrna", "Figma"],
  ["Tvvilio", "Twilio"],
  ["Amazon Web Servces", "Amazon Web Services"],
];

/** Ordinary names that happen to be close. */
const DIFFERENT: [string, string][] = [
  ["Motion", "Notion"],
  ["Loom", "Zoom"],
  ["Sigma", "Figma"],
  ["Canvas", "Canva"],
  ["Slick", "Slack"],
  ["Strive", "Stripe"],
  ["GitLab", "GitHub"],
  ["Datalog", "Datadog"],
  ["Databricks", "Datadog"],
  ["Bell", "Dell"],
  ["Deel", "Dell"],
  ["Mira", "Miro"],
  ["Camp", "Ramp"],
  ["Ado", "Ada"],
  ["Tokenquay", "OpenAI"],
  ["Leadmoor Direct", "LinkedIn"],
  ["Delta", "Dell"],
  ["Calendar", "Calendly"],
  ["Trello", "Twilio"],
  ["Stables", "Staples"],
  ["Uline", "Uber"],
];

const OFFICE = [
  "OpenAI", "Anthropic", "GitHub", "GitLab", "Datadog", "Databricks", "Snowflake", "Notion", "Slack", "Zoom", "Loom",
  "Miro", "Figma", "Canva", "Adobe", "Asana", "Atlassian", "Airtable", "Amazon Web Services", "Google Cloud",
  "Google Ads", "Microsoft", "Microsoft Advertising", "Cloudflare", "Vercel", "Sentry", "Segment", "PagerDuty",
  "Twilio", "Trello", "Zendesk", "Intercom", "Front", "HubSpot", "Salesforce", "LinkedIn", "Indeed", "Greenhouse",
  "Lever", "Calendly", "Eventbrite", "Marriott", "Hilton", "Hyatt", "Delta Air Lines", "United Airlines",
  "American Airlines", "Uber", "Lyft", "Hertz", "Avis", "Dell", "Lenovo", "Apple", "Samsara", "Zebra Technologies",
  "CDW", "Staples", "Uline", "Verizon", "AT&T", "T-Mobile", "RingCentral", "Dialpad", "Coursera", "Udemy",
  "Pluralsight", "Gartner", "Statista", "Upwork", "Fiverr", "DocuSign", "Dropbox", "Box", "Stripe", "Brex", "Ramp",
  "Gusto", "Rippling", "Okta", "Grammarly", "Mailchimp", "Klaviyo", "Semrush", "Ahrefs", "Webflow", "Zapier",
  "Linear", "Retool", "Postman", "JetBrains", "Docker", "MongoDB", "Redis", "Elastic", "Fastly", "Akamai", "Garmin",
  "Tokenquay", "Leadmoor Direct",
];

describe("names that imitate an approved vendor", () => {
  it.each(IMITATIONS)("%s looks like %s", (name, approved) => {
    expect(imitates(name, approved)).toBe(true);
  });

  it.each(DIFFERENT)("%s is not mistaken for %s", (name, approved) => {
    expect(imitates(name, approved)).toBe(false);
  });

  it("does not confuse any two of a hundred ordinary vendors", () => {
    const confused = OFFICE.flatMap((a) => OFFICE.filter((b) => a !== b && imitates(a, b)).map((b) => `${a} / ${b}`));
    expect(confused).toEqual([]);
  });

  it("copes with empty and symbol-only names", () => {
    expect(imitates("", "Notion")).toBe(false);
    expect(imitates("---", "Notion")).toBe(false);
    expect(imitates("Notion", "")).toBe(false);
    expect(imitates("", "")).toBe(false);
  });
});
