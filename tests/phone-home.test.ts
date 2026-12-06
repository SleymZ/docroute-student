import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("the phone home map is three small static masks in the same crop", () => {
  for (const file of ["phone-europe", "phone-listed", "phone-route"]) {
    const svg = read(`public/map/${file}.svg`);
    assert.match(svg, /viewBox="130 60 640 520"/, file);
    assert.ok(svg.length < 120_000, `${file} ${svg.length}`);
  }
  assert.match(read("src/components/home/PhoneHero.tsx"), /viewBox="130 60 640 520"/);
  // The map is not inlined into the page HTML.
  assert.doesNotMatch(read("src/components/home/PhoneHero.tsx"), /europe-map-paths/);
});

test("/home: one hero for every screen, with the country match inside the form", () => {
  const page = read("src/app/home/page.tsx");
  // Owner decision 2026-12-06 (new structure): the centred hero serves
  // phones too, so the separate phone hero is gone.
  assert.doesNotMatch(page, /<PhoneHero /);
  // Owner decision 2026-12-06: "Not sure yet? Find my country" is step 2 of
  // the route form, for every screen size, so the separate teaser is gone.
  const form = read("src/components/RouteForm.tsx");
  assert.match(form, /href=\{`\/match\?purpose=\$\{purpose\}`\}/);
  assert.match(form, /Not sure yet\? Find my country/);
  assert.doesNotMatch(read("src/components/home/HomeSections.tsx"), /PhoneMatchTeaser/);
});

test("/home like the Airbnb mockup: deadline cards, checked countries and numbers from the data", () => {
  const browse = read("src/components/home/HomeBrowse.tsx");
  assert.match(browse, /upcomingFacultyDeadlines\(verifiedPrograms, today\)/);
  // One card per university, so a photo never repeats.
  assert.match(browse, /!seen\.has\(row\.universityId\)/);
  assert.match(browse, /href=\{row\.universityHref\}/);
  // Countries come from the data, never a hand-written list.
  assert.match(browse, /verifiedPrograms\.map\(\(program\) => program\.countryCode\)/);
  assert.match(browse, /purposeRoute\(code, purpose\)\.coverage === "verified"/);
  const page = read("src/app/home/page.tsx");
  assert.match(page, /<HomeUniversities today=\{today\} locale=\{locale\} \/>/);
  assert.match(page, /<HomeCountries \/>/);
  assert.match(page, /<HomePlanBanner today=\{today\} \/>/);
  for (const locale of ["ru", "es", "zh", "hi"]) {
    const catalog = JSON.parse(read(`src/i18n/catalogs/${locale}.json`));
    for (const key of ["Where are you moving?", "Countries with a checked route", "Checked route"]) {
      assert.ok(catalog[key], `${locale}: ${key}`);
    }
  }
});

test("every university with a verified route has a free-licence photo with its credit", async () => {
  const { universityPhotos } = await import("../src/data/university-photos");
  const { verifiedPrograms } = await import("../src/data/verified-programs");
  for (const id of new Set(verifiedPrograms.map((program) => program.universityId))) {
    const photo = universityPhotos[id];
    assert.ok(photo, `photo for ${id}`);
    assert.match(photo.src, /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//);
    assert.match(photo.license, /^(CC0|CC BY(-SA)? [34]\.0)$/);
    assert.match(photo.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.ok(photo.author);
  }
  // The card shows the credit the licences require.
  assert.match(read("src/components/home/HomeBrowse.tsx"), /href=\{photo\.page\}/);
});
