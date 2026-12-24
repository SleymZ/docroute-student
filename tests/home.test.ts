import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

function sourceFiles(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (statSync(join(root, path)).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

test("the site address is the timetable: one home page, no entry page, no /home", () => {
  const page = read("src/app/page.tsx");
  assert.match(page, /<TimetablePlanner/);
  assert.match(page, /<TimetableSheet timetable=\{timetable\} locale=\{locale\} \/>/);
  assert.equal(existsSync(join(root, "src/app/home")), false);
  // Old links keep working, with their answers in the new names.
  const proxy = read("src/proxy.ts");
  assert.match(proxy, /if \(address === "\/home"\) return homeRedirect\(request\);/);
  assert.match(proxy, /if \(purpose\) params\.set\("for", purpose\);/);
  for (const file of sourceFiles("src")) {
    if (file === "src/proxy.ts") continue;
    assert.doesNotMatch(read(file), /href=\{?["'`]\/home(["'`?#])/, file);
  }
});

test("the old home address redirects with its answers", async () => {
  const { proxy } = await import("../src/proxy");
  const { NextRequest } = await import("next/server");
  const answer = await proxy(
    new NextRequest("https://docroute.app/home?purpose=work&destination=Czechia&program=Medicine&utm_source=tiktok"),
  );
  assert.equal(answer.status, 308);
  const target = new URL(answer.headers.get("location")!);
  assert.equal(target.pathname, "/");
  assert.equal(target.searchParams.get("for"), "work");
  assert.equal(target.searchParams.get("to"), "CZ");
  assert.equal(target.searchParams.get("field"), "Medicine");
  assert.equal(target.searchParams.get("utm_source"), "tiktok");
  assert.equal(target.searchParams.get("purpose"), null);
});

test("a language address serves the same page in that language and remembers it", async () => {
  const { proxy } = await import("../src/proxy");
  const { NextRequest } = await import("next/server");
  const answer = await proxy(new NextRequest("https://docroute.app/ru/deadlines?country=sk"));
  assert.equal(new URL(answer.headers.get("x-middleware-rewrite")!).pathname, "/deadlines");
  assert.equal(answer.headers.get("x-middleware-request-x-docroute-locale"), "ru");
  assert.match(answer.headers.get("set-cookie") ?? "", /docroute-lang=ru/);
  const root = await proxy(new NextRequest("https://docroute.app/es"));
  assert.equal(new URL(root.headers.get("x-middleware-rewrite")!).pathname, "/");
  // English has no prefix.
  const english = await proxy(new NextRequest("https://docroute.app/en/countries/sk"));
  assert.equal(english.status, 308);
  assert.equal(new URL(english.headers.get("location")!).pathname, "/countries/sk");
  // A page that only starts like a language is left alone.
  const other = await proxy(new NextRequest("https://docroute.app/rules"));
  assert.equal(other.headers.get("x-middleware-rewrite"), null);
});

test("a sign-in code that lands on the bare domain finishes the sign-in", async () => {
  const { proxy } = await import("../src/proxy");
  const { NextRequest } = await import("next/server");
  for (const path of ["/", "/home"]) {
    const answer = await proxy(new NextRequest(`https://docroute.app${path}?code=abc`));
    const target = new URL(answer.headers.get("location")!);
    assert.equal(target.pathname, "/auth/callback");
    assert.equal(target.searchParams.get("code"), "abc");
  }
});

test("the first-visit cookie is gone and the language cookie is in the policy", async () => {
  const { browserStorageItems } = await import("../src/data/legal");
  const names = browserStorageItems.map((item) => item.name as string);
  assert.ok(!names.includes("docroute-visited"));
  assert.ok(names.includes("docroute-lang"));
  assert.doesNotMatch(read("src/proxy.ts"), /docroute-visited|VISITED_COOKIE/);
  const { hasAuthCookie } = await import("../src/lib/visited");
  assert.equal(hasAuthCookie(["sb-abc-auth-token"]), true);
  assert.equal(hasAuthCookie(["sb-abc-auth-token.0", "sb-abc-auth-token.1"]), true);
  assert.equal(hasAuthCookie(["sb-abc-auth-token-code-verifier"]), false);
});

test("the header has four links and one menu button, no wall in front of the site", () => {
  const menu = read("src/components/AuthNavigation.tsx");
  for (const href of ["/deadlines", "/explore", "/countries", "/match"]) assert.ok(menu.includes(`href: "${href}"`), href);
  assert.match(menu, /aria-expanded=\{open\}/);
  assert.match(menu, /aria-label="Main navigation"/);
  assert.match(read("src/components/SiteFooter.tsx"), /href: "\/deadlines"/);
});

test("the logo stays as it is, everywhere the brand is shown", () => {
  for (const file of [
    "src/components/AuthScreen.tsx",
    "src/components/UpdatePasswordScreen.tsx",
  ]) {
    assert.match(read(file), /<Header \/>/, file);
  }
  assert.match(read("src/components/Header.tsx"), /<LogoMark /);
  const logo = read("src/components/Logo.tsx");
  assert.match(logo, /export const BRAND_COLOR = "var\(--coral\)";/);
  for (const part of ["logoRingPath", "logoEuropePath", "logoPlanePath", "logoSwooshPath"]) {
    assert.match(logo, new RegExp(`export const ${part}`), part);
  }
  assert.match(logo, /Doc<span style=\{\{ color: BRAND_COLOR \}\} translate="no">Route<\/span>/);
  const icon = read("src/app/icon.svg");
  assert.ok(icon.includes("#D4502F") && icon.includes("#FF795F"), "favicon in both corals");
});

test("the passport starts from the visitor's country outside the EU, never stored", () => {
  const visitor = read("src/lib/visitor.ts");
  assert.match(visitor, /x-vercel-ip-country/);
  assert.match(visitor, /!isEuEeaSwiss\(code\)/);
  assert.doesNotMatch(visitor, /cookies\(|localStorage|supabase/);
});

test("home hangs every open verified deadline as a window and counts them in the headline", () => {
  const page = read("src/app/page.tsx");
  assert.match(page, /const open = upcomingFacultyDeadlines\(verifiedPrograms, today\);/);
  assert.match(page, /windowsLine\(open\.length, locale\)/);
  assert.match(page, /<OpenWindows rows=\{open\} start=\{0\}/);
  // Countries and their depth come from the data, never a hand-written list.
  assert.match(read("src/components/home/HomeSections.tsx"), /checkedCoverage\(/);
  assert.match(read("src/lib/coverage.ts"), /timetableDestinations\(\)/);
});

test("the headline keeps the noun and the verb right for every number of windows", async () => {
  const { lineWidth, windowsLine } = await import("../src/lib/open-windows");
  const line = (count: number, locale: "en" | "ru" | "es") => windowsLine(count, locale).replaceAll("\u00A0", " ");
  assert.equal(line(1, "ru"), "1 окно в Европу ещё открыто");
  assert.equal(line(3, "ru"), "3 окна в Европу ещё открыты");
  assert.equal(line(21, "ru"), "21 окно в Европу ещё открыто");
  assert.equal(line(40, "ru"), "40 окон в Европу ещё открыты");
  assert.equal(line(1, "en"), "1 window to Europe is still open");
  assert.equal(line(40, "es"), "40 ventanas a Europa siguen abiertas");
  // In summer nothing is open: the line then says what the site is for.
  assert.equal(line(0, "en"), "Your window to Europe");
  for (const locale of ["en", "ru", "es", "zh", "hi"] as const) {
    assert.ok(lineWidth(windowsLine(40, locale)) > 8, locale);
  }
});

test("every university with a verified route has a free-licence photo with its credit", async () => {
  const { universityPhotos } = await import("../src/data/university-photos");
  const { verifiedPrograms } = await import("../src/data/verified-programs");
  for (const program of verifiedPrograms) {
    const photo = universityPhotos[program.universityId];
    assert.ok(photo, `photo for ${program.universityName}`);
    assert.match(photo.src, /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//);
    assert.match(photo.license, /^(CC0|CC BY(-SA)? [34]\.0|CC BY(-SA)? 2\.0)$/);
    assert.match(photo.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.ok(photo.author);
  }
  // The university page shows it with the author and the licence.
  assert.match(read("src/app/universities/[id]/page.tsx"), /photo=\{universityPhotos\[university\.id\]\}\s+showCredit/);
});

test("the decision times on the home page are the checked rules", async () => {
  const { decisionTimes, longestDecision } = await import("../src/lib/decision-times");
  const days = Object.fromEntries(decisionTimes.flatMap((country) => country.times.map((time) => [time.id, time.days])));
  assert.deepEqual(days, {
    "sk-blue-card": 30,
    "sk-work": 60,
    "sk-study": 90,
    "sk-family": 90,
    "sk-business": 90,
    "cz-study": 60,
    "cz-work": 90,
    "cz-business": 120,
    "cz-family": 270,
  });
  assert.equal(longestDecision, 270);
  for (const country of decisionTimes) assert.match(country.source.url, /^https:\/\//);
});
