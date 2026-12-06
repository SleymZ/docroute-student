import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import universities from "../src/data/universities.json";
import { universityCountryCodes } from "../src/data/university-countries";
import { canUse, FREE_PLUS_LAST_DAY, freePlusActive, isImportantStep, lockedStepCount, needsAccount, openStepIds, signUpHref, stepAccess, tierFromPlan } from "../src/lib/access";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("guests browse; free builds a short route; plus gets everything", () => {
  assert.equal(canUse("guest", "browse"), true);
  assert.equal(canUse("guest", "buildRoute"), false);
  assert.equal(canUse("free", "buildRoute"), true);
  for (const feature of ["fullChecklist", "dates", "saveMyRoute", "exportFiles", "emailReminders"] as const) {
    assert.equal(canUse("free", feature), false, feature);
    assert.equal(canUse("plus", feature), true, feature);
  }
});

test("the Free plan opens the key steps of a stage and locks the rest in place", () => {
  const tasks = [
    { id: "a", status: "action" },
    { id: "b", status: "action" },
    { id: "c", status: "attention" },
    { id: "d", status: "information" },
    { id: "e", status: "attention" },
  ];
  assert.deepEqual(
    stepAccess(tasks, "free").map((item) => `${item.task.id}:${item.locked ? "locked" : "open"}`),
    ["a:open", "b:locked", "c:open", "d:locked", "e:open"],
  );
  assert.equal(lockedStepCount(tasks, "free"), 2);
  assert.equal(lockedStepCount(tasks, "guest"), 2);
  assert.equal(lockedStepCount(tasks, "plus"), 0);
  assert.ok(stepAccess(tasks, "plus").every((item) => !item.locked));
  assert.equal(isImportantStep({ status: "action" }, 0), true, "the first step starts the stage");
  assert.deepEqual([...openStepIds([{ tasks }], "free")].sort(), ["a", "c", "e"]);
  // Order and count are kept, so the visitor sees how much is behind Plus.
  assert.equal(stepAccess(tasks, "free").length, tasks.length);
});

test("a locked step renders none of the real step", () => {
  const source = read("src/components/Plus.tsx");
  const locked = source.slice(source.indexOf("export function LockedStep"), source.indexOf("export function PlusMoreSteps"));
  // Props are only position, class and tag: nothing from the step itself.
  assert.match(locked, /\{ order: number; className\?: string; as\?: "li" \| "article" \}/);
  assert.doesNotMatch(locked, /task|title|description|sourceIds|dueLabel/i);
  assert.match(locked, /href="\/plus"/);
});

test("Plus needs a plus row that has not ended (outside the free Plus month)", () => {
  const now = new Date("2027-01-05T12:00:00Z");
  assert.equal(tierFromPlan(null, now), "free");
  assert.equal(tierFromPlan({ plan: "free", plus_until: null }, now), "free");
  assert.equal(tierFromPlan({ plan: "plus", plus_until: null }, now), "plus");
  assert.equal(tierFromPlan({ plan: "plus", plus_until: "2027-02-01T00:00:00Z" }, now), "plus");
  assert.equal(tierFromPlan({ plan: "plus", plus_until: "2027-01-01T00:00:00Z" }, now), "free");
});

test("every route asks a guest to sign up first; browsing stays public", () => {
  for (const path of ["/route/work", "/route/preview", "/route/full", "/explore/profile", "/my-route", "/account/match", "/stories/new"]) {
    assert.equal(needsAccount(path), true, path);
  }
  for (const path of ["/", "/home", "/explore", "/explore/top", "/explore/universities", "/universities/x", "/stories", "/stories/abc", "/plus", "/routes-guide"]) {
    assert.equal(needsAccount(path), false, path);
  }
  assert.equal(signUpHref("/route/work?citizenship=UA"), "/auth?mode=signup&next=%2Froute%2Fwork%3Fcitizenship%3DUA");
  const proxy = read("src/proxy.ts");
  assert.match(proxy, /signedIn === false && needsAccount\(/);
  assert.match(proxy, /signUpHref\(/);
});

test("route screens lock the non-key steps and lock dates and files on Free", () => {
  for (const screen of ["WorkRouteScreen", "CzechiaRouteScreen", "PurposeRouteScreen", "RoutePreviewScreen"]) {
    const source = read(`src/components/${screen}.tsx`);
    assert.match(source, /useAccess\(\)/, screen);
    assert.match(source, /stepAccess\(stage\.tasks, access\.tier\)\.map\(\(\{ task, locked \}, order\) => \{\s+if \(locked\) return <LockedStep /, screen);
    assert.match(source, /<PlusMoreSteps /, screen);
    assert.match(source, /<PlusFeature feature="dates" \/>/, screen);
    assert.match(source, /access\.plus && isIsoDate\(rawMoveDate\)/, screen);
  }
  for (const screen of ["FullPathScreen", "CountryGuideScreen"]) {
    const source = read(`src/components/${screen}.tsx`);
    assert.match(source, /stepAccess\(stage\.tasks, access\.tier\)\.map\(\(\{ task, locked \}, order\) => \{\s+if \(locked\) return <LockedStep /, screen);
  }
  assert.match(read("src/components/SaveRoutePdf.tsx"), /if \(!access\.plus\)/);
  assert.match(read("src/components/ConfirmRoute.tsx"), /<PlusFeature feature="save" \/>/);
});

test("saving to My route is Plus-only in the database too", () => {
  const sql = read("supabase/migrations/20261105120000_account_plans.sql");
  assert.match(sql, /alter table public\.account_plans enable row level security/);
  assert.match(sql, /grant select on table public\.account_plans to authenticated/);
  assert.doesNotMatch(sql, /grant (insert|update)[^;]*account_plans/);
  assert.match(sql, /with check \(\(select auth\.uid\(\)\) = user_id and \(select public\.has_plus\(\)\)\)/);
});

test("the map links to every country that has universities", () => {
  const codes = new Set((universities as { universities: { countryCode: string }[] }).universities.map((u) => u.countryCode));
  const mapSource = read("src/lib/europe-map.ts");
  const onMap = [...mapSource.matchAll(/"\d{3}": "([A-Z]{2})"/g)].map((m) => m[1]);
  const expected = onMap.filter((code) => codes.has(code)).sort();
  assert.deepEqual([...universityCountryCodes].sort(), expected);
  assert.ok(universityCountryCodes.has("SK") && universityCountryCodes.has("DE"));
});

test("free Plus month: every account has Plus until 18 December 2026, then its own plan", () => {
  const during = new Date("2026-12-18T23:59:00+01:00");
  const after = new Date("2026-12-19T00:00:01+01:00");
  assert.equal(freePlusActive(during), true);
  assert.equal(freePlusActive(after), false);
  assert.equal(tierFromPlan(null, during), "plus");
  assert.equal(tierFromPlan({ plan: "free", plus_until: null }, during), "plus");
  assert.equal(tierFromPlan(null, after), "free");
  assert.equal(tierFromPlan({ plan: "plus", plus_until: null }, after), "plus");
  // Guests still need an account.
  assert.equal(canUse("guest", "buildRoute"), false);
  // Same date in the database, and Plus is not sold during the month.
  assert.match(read("supabase/migrations/20261118120000_free_plus_month.sql"), /now\(\) < timestamptz '2026-12-19 00:00:00\+01'/);
  assert.match(read("src/app/api/billing/checkout/route.ts"), /if \(freePlusActive\(\)\) return NextResponse\.json\(\{ error: "free-plus-month" \}/);
  assert.match(read("src/components/FreePlusBadge.tsx"), /if \(!freePlusActive\(\)\) return null;/);
});

test("the free Plus end date shown on the site carries its year", () => {
  assert.equal(FREE_PLUS_LAST_DAY, "18 December 2026");
});

test("home countries block does not call Switzerland an EU country", () => {
  const browse = readFileSync(join(process.env.REPO_ROOT ?? process.cwd(), "src/components/home/HomeBrowse.tsx"), "utf8");
  assert.doesNotMatch(browse, /other EU countries/i);
  assert.match(browse, /Other countries in Europe: official links for every step\./);
});
