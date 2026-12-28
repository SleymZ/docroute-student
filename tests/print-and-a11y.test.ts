import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("every route page can be saved as PDF with a source note", () => {
  for (const screen of ["RoutePreviewScreen", "WorkRouteScreen", "CzechiaRouteScreen"]) {
    const source = read(`src/components/${screen}.tsx`);
    assert.match(source, /<SaveRoutePdf /, screen);
    assert.match(source, /<PrintNote asOfDate=\{asOfDate\} \/>/, screen);
  }
});

test("printing hides site chrome and uses the light theme", () => {
  const css = read("src/app/globals.css");
  const print = css.slice(css.lastIndexOf("@media print"));
  assert.match(print, /color-scheme: light/);
  assert.match(print, /\[data-print-hide\]/);
  assert.match(read("src/components/Header.tsx"), /data-print-hide/);
  assert.match(read("src/components/WaitlistCta.tsx"), /data-print-hide/);
  assert.match(read("src/components/SiteFooter.tsx"), /<footer [^>]*data-print-hide/);
  assert.match(read("src/components/CookieNotice.module.css"), /@media print/);
});

test("the university image role does not contain the credit links", () => {
  const source = read("src/components/UniversityImage.tsx");
  const roleAt = source.indexOf('role={url ? "img"');
  const creditAt = source.indexOf("className={styles.credit}");
  assert.ok(roleAt > 0 && creditAt > roleAt);
  // The element with role="img" closes before the credit block starts.
  const between = source.slice(roleAt, source.lastIndexOf("<div", creditAt));
  const opens = (between.match(/<div\b(?![^>]*\/>)/g) ?? []).length;
  const closes = (between.match(/<\/div>/g) ?? []).length;
  assert.ok(closes > opens, "credit is outside the image element");
});

test("the password field has its own accessible name", () => {
  const source = readFileSync(join(process.env.REPO_ROOT ?? process.cwd(), "src/components/AuthScreen.tsx"), "utf8");
  const input = source.slice(source.indexOf('name="password"') - 200, source.indexOf('name="password"') + 200);
  assert.match(input, /aria-label="Password"/);
});

test("tight headings leave room for Hindi and Chinese letters", () => {
  const globals = read("src/app/globals.css");
  assert.match(globals, /:root:lang\(hi\) \{\s*--lead: 1\.\d+;/);
  assert.match(globals, /:root:lang\(zh\) \{\s*--lead: 1\.\d+;/);
  const files = readdirSync(join(root, "src"), { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".css"));
  for (const file of files) {
    const css = read(join("src", file)).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/\bh[1-3]\b/.test(selector)) continue;
      const height = body.match(/line-height:\s*([^;]+);/)?.[1];
      if (height && Number(height) < 1.2) assert.fail(`${file}: "${selector.trim()}" needs line-height: max(${height}, var(--lead))`);
    }
  }
});

test("nothing is painted over the university photos", () => {
  assert.doesNotMatch(read("src/components/UniversityImage.tsx"), /overlay/);
  const css = read("src/components/UniversityImage.module.css");
  // Above the photo (z-index 1) there are only the small label and the
  // credit; the placeholder and its words lie below it.
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/z-index:\s*[2-9]/.test(body)) assert.match(selector, /visualLabel|credit|placeholder/);
  }
});
