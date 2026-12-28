import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { keepCampaignTags, prepareAnalyticsEvent, stripQuery } from "../src/lib/analytics";
import { buildFeedbackInsert, feedbackPage } from "../src/lib/feedback";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("feedback keeps only the path, a valid rating and trimmed text", () => {
  assert.equal(feedbackPage("/route/work?citizenship=UA&move=2027-01-01"), "/route/work");
  assert.equal(feedbackPage("route#x"), "/route");
  assert.deepEqual(
    buildFeedbackInsert({ pathname: "/route/work?citizenship=UA", route: "work-sk", rating: 4, message: "  ok  " }),
    { page: "/route/work", route: "work-sk", rating: 4, message: "ok" },
  );
  assert.equal(buildFeedbackInsert({ pathname: "/", rating: null, message: "   " }), null);
  assert.equal(buildFeedbackInsert({ pathname: "/", rating: 7, message: "" }), null);
  assert.equal(buildFeedbackInsert({ pathname: "/", message: "x".repeat(2001) }), null);
  assert.equal(buildFeedbackInsert({ pathname: "/", route: "pets-sk", rating: 2 })?.route, null);
});

test("feedback table is insert-only and rejects query strings", () => {
  const sql = read("supabase/migrations/20261028200000_feedback.sql");
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on table public\.feedback from public, anon, authenticated/);
  assert.match(sql, /grant insert \(page, route, rating, message\) on table public\.feedback to anon, authenticated/);
  assert.doesNotMatch(sql, /for (select|update|delete|all)/);
  assert.match(sql, /position\('\?' in page\) = 0/);
});

test("analytics events never carry route answers and stop without consent", () => {
  assert.equal(stripQuery("https://x.app/route/work?citizenship=UA#a"), "https://x.app/route/work");
  assert.deepEqual(prepareAnalyticsEvent({ url: "/route/czechia?purpose=study" }, true), { url: "/route/czechia" });
  assert.equal(prepareAnalyticsEvent({ url: "/" }, false), null);
});

test("analytics keep only safe campaign tags, so a post's link can be counted", () => {
  assert.deepEqual(
    prepareAnalyticsEvent({ url: "https://x.app/home?utm_source=tiktok&utm_medium=social&utm_campaign=ru_deadlines&citizenship=UA#top" }, true),
    { url: "https://x.app/home?utm_source=tiktok&utm_medium=social&utm_campaign=ru_deadlines" },
  );
  // Route answers next to a tag still go.
  assert.equal(keepCampaignTags("/route/work?utm_source=ig&citizenship=UA&move=2027-08-01"), "/route/work?utm_source=ig");
  // A tag that could hold personal data (spaces, @) is dropped.
  assert.equal(keepCampaignTags("/home?utm_source=me@mail.com&utm_content=hello%20world"), "/home");
  assert.equal(keepCampaignTags("/home?utm_term=" + "a".repeat(65)), "/home");
  assert.equal(keepCampaignTags("/deadlines"), "/deadlines");
  // Feedback keeps stripping everything after "?".
  assert.equal(stripQuery("/home?utm_source=ig"), "/home");
});

test("cookieless statistics run for everyone except Necessary only, in production", () => {
  const loader = read("src/components/ConsentedAnalytics.tsx");
  assert.match(loader, /if \(statisticsAllowed\(\)\) load\(\)/);
  assert.match(loader, /prepareAnalyticsEvent\(event, statisticsAllowed\(\)\)/);
  assert.doesNotMatch(loader, /hasOptionalConsent/);
  assert.match(loader, /NEXT_PUBLIC_VERCEL_ENV !== "production"/);
  assert.match(read("src/app/layout.tsx"), /<ConsentedAnalytics \/>/);
  assert.match(read("src/app/cookies/page.tsx"), /Vercel\s+Web Analytics/);
  assert.match(read("src/app/privacy/page.tsx"), /Visit statistics, unless you choose \\u201cNecessary only\\u201d/);
});

test("every route page asks for feedback", () => {
  for (const screen of ["RoutePreviewScreen", "WorkRouteScreen", "CzechiaRouteScreen"]) {
    assert.match(read(`src/components/${screen}.tsx`), /<FeedbackForm route=/, screen);
  }
  assert.match(read("src/components/SiteFooter.tsx"), /href: "\/feedback"/);
});

test("statistics are on by default, off after Necessary only or with Global Privacy Control", async () => {
  const store = new Map<string, string>();
  const nav: { globalPrivacyControl?: boolean } = {};
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    },
    navigator: nav,
    dispatchEvent: () => true,
  };
  const { statisticsAllowed, saveCookieConsent } = await import("../src/lib/cookie-consent");
  assert.equal(statisticsAllowed(), true); // no choice yet
  saveCookieConsent("all");
  assert.equal(statisticsAllowed(), true);
  saveCookieConsent("necessary");
  assert.equal(statisticsAllowed(), false);
  saveCookieConsent("all");
  nav.globalPrivacyControl = true;
  assert.equal(statisticsAllowed(), false);
  delete (globalThis as unknown as { window?: unknown }).window;
});
