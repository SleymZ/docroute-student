import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

function filesNamed(name: string, dir = "src/app"): string[] {
  return readdirSync(join(root, dir)).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(join(root, path)).isDirectory() ? filesNamed(name, path) : entry === name ? [path] : [];
  });
}

test("the list of texts for the browser is current (npm run i18n:client)", async () => {
  const { clientKeys } = await import("../scripts/i18n/lib.mjs");
  const catalog = JSON.parse(read("src/i18n/catalogs/ru.json"));
  assert.deepEqual(JSON.parse(read("src/i18n/client-keys.json")), clientKeys(root, Object.keys(catalog)));
});

test("every page is translated on the server", () => {
  // The layout renders in parallel and not at all on client navigation, so
  // each page prepares the language itself. Otherwise its texts would need
  // the dictionary in the browser, which has only the short list.
  for (const path of [...filesNamed("page.tsx"), ...filesNamed("not-found.tsx")]) {
    assert.match(read(path), /await prepareServerLocale\(\);/, path);
  }
});

test("pages that build texts in the browser get the full dictionary", async () => {
  const { FULL_DICTIONARY_SEGMENTS } = await import("../scripts/i18n/lib.mjs");
  for (const segment of FULL_DICTIONARY_SEGMENTS as string[]) {
    assert.match(read(join(relative("", segment), "layout.tsx")), /<FullDictionary>/, segment);
  }
  assert.match(read("src/app/layout.tsx"), /dictionary=\{browserDictionaryFor\(locale\)\}/);
});
