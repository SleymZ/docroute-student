import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { canUse, isImportantStep, lockedStepCount, needsAccount, OPEN_BETA, openStepIds, signUpHref, stepAccess, tierFromPlan } from "../src/lib/access";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("open beta: a guest gets every route, step, date and file; storing needs an account", () => {
  assert.equal(OPEN_BETA, true);
  for (const feature of ["browse", "buildRoute", "fullChecklist", "dates", "paperCheck", "exportFiles"] as const) {
    assert.equal(canUse("guest", feature), true, feature);
    assert.equal(canUse("free", feature), true, feature);
  }
  assert.equal(canUse("guest", "saveMyRoute"), false);
  assert.equal(canUse("free", "saveMyRoute"), true);
  assert.equal(tierFromPlan(null), "plus");
  // useAccess tells the route screens the same.
  assert.match(read("src/hooks/useAccess.ts"), /plus: OPEN_BETA \|\| shown === "plus"/);
  // The database agrees, and nothing is sold meanwhile.
  assert.match(read("supabase/migrations/20261223120000_open_beta.sql"), /select \(select auth\.uid\(\)\) is not null;/);
  assert.match(read("src/app/api/billing/checkout/route.ts"), /if \(OPEN_BETA\) return NextResponse\.json\(\{ error: "open-beta" \}/);
});

test("after the beta: guests browse; free builds a short route; plus gets everything", () => {
  assert.equal(canUse("guest", "browse", false), true);
  assert.equal(canUse("guest", "buildRoute", false), false);
  assert.equal(canUse("free", "buildRoute", false), true);
  for (const feature of ["fullChecklist", "dates", "paperCheck", "saveMyRoute", "exportFiles", "emailReminders"] as const) {
    assert.equal(canUse("free", feature, false), false, feature);
    assert.equal(canUse("plus", feature, false), true, feature);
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
    stepAccess(tasks, "free", false).map((item) => `${item.task.id}:${item.locked ? "locked" : "open"}`),
    ["a:open", "b:locked", "c:open", "d:locked", "e:open"],
  );
  assert.equal(lockedStepCount(tasks, "free", false), 2);
  assert.equal(lockedStepCount(tasks, "guest", false), 2);
  assert.equal(lockedStepCount(tasks, "plus"), 0);
  assert.ok(stepAccess(tasks, "plus").every((item) => !item.locked));
  // Open beta: nothing is locked for anyone.
  assert.equal(lockedStepCount(tasks, "guest"), 0);
  assert.equal(isImportantStep({ status: "action" }, 0), true, "the first step starts the stage");
  assert.deepEqual([...openStepIds([{ tasks }], "free", false)].sort(), ["a", "c", "e"]);
  // Order and count are kept, so the visitor sees how much is behind Plus.
  assert.equal(stepAccess(tasks, "free", false).length, tasks.length);
});

test("a locked step renders none of the real step", () => {
  const source = read("src/components/Plus.tsx");
  const locked = source.slice(source.indexOf("export function LockedStep"), source.indexOf("export function PlusMoreSteps"));
  // Props are only position, class and tag: nothing from the step itself.
  assert.match(locked, /\{ order: number; className\?: string; as\?: "li" \| "article" \}/);
  assert.doesNotMatch(locked, /task|title|description|sourceIds|dueLabel/i);
  assert.match(locked, /href="\/plus"/);
});

test("after the beta Plus needs a plus row that has not ended", () => {
  const now = new Date("2027-01-05T12:00:00Z");
  assert.equal(tierFromPlan(null, now, false), "free");
  assert.equal(tierFromPlan({ plan: "free", plus_until: null }, now, false), "free");
  assert.equal(tierFromPlan({ plan: "plus", plus_until: null }, now, false), "plus");
  assert.equal(tierFromPlan({ plan: "plus", plus_until: "2027-02-01T00:00:00Z" }, now, false), "plus");
  assert.equal(tierFromPlan({ plan: "plus", plus_until: "2027-01-01T00:00:00Z" }, now, false), "free");
});

test("only pages that store something ask a guest to sign up", () => {
  for (const path of ["/my-route", "/account/match", "/stories/new"]) assert.equal(needsAccount(path), true, path);
  for (const path of ["/", "/route/work", "/route/preview", "/explore/profile", "/move/slovakia/study", "/explore", "/universities/x", "/stories", "/plus"]) {
    assert.equal(needsAccount(path), false, path);
  }
  // After the beta the routes ask again.
  for (const path of ["/route/work", "/route/full", "/explore/profile"]) assert.equal(needsAccount(path, false), true, path);
  assert.equal(needsAccount("/routes-guide", false), false);
  assert.equal(signUpHref("/route/work?citizenship=UA"), "/auth?mode=signup&next=%2Froute%2Fwork%3Fcitizenship%3DUA");
  const proxy = read("src/proxy.ts");
  assert.match(proxy, /signedIn === false && needsAccount\(pathname\)/);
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

