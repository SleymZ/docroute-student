import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { askWikimedia, isInCountry, isPhotoFile } from "@/lib/wikimedia";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Answers the questions in turn and writes down how each was asked. */
function answers(...bodies: unknown[]) {
  const asked: RequestInit[] = [];
  globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
    asked.push(init);
    return new Response(JSON.stringify(bodies[asked.length - 1]), { status: 200 });
  }) as typeof fetch;
  return asked;
}

const how = { headers: {}, seconds: 60 };
const busy = { error: { code: "cirrussearch-too-busy-error" } };

test("an answer is asked for once and remembered", async () => {
  const asked = answers({ search: [] });
  assert.deepEqual(await askWikimedia("https://www.wikidata.org/w/api.php", how), { search: [] });
  assert.equal(asked.length, 1);
  assert.deepEqual((asked[0] as { next?: unknown }).next, { revalidate: 60 });
});

test("'too busy' is not taken for an answer: the second question goes past the cache", async () => {
  const asked = answers(busy, { search: ["found"] });
  assert.deepEqual(await askWikimedia("https://www.wikidata.org/w/api.php", how), { search: ["found"] });
  assert.equal(asked.length, 2);
  assert.equal(asked[1].cache, "no-store");
});

test("two refusals are an error, not an empty answer", async () => {
  answers(busy, busy);
  await assert.rejects(askWikimedia("https://www.wikidata.org/w/api.php", how), /too-busy/);
});

test("logos and coats of arms are not photos", () => {
  for (const file of ["Logotyp AU.png", "Logo_univerzity.jpg", "Coat_of_arms_of_X.jpg", "Seal.svg", "Wappen Universität.jpg"]) {
    assert.equal(isPhotoFile(file), false, file);
  }
  for (const file of ["1 oxford aerial panorama 2016.jpg", "Praha,_Univerzita_Karlova.JPG", "Sealand college.jpeg", "Main building.tif"]) {
    assert.equal(isPhotoFile(file), true, file);
  }
});

test("a university of the same name in another country is not taken", () => {
  const country = (...ids: string[]) => ids.map((id) => ({ mainsnak: { datavalue: { value: { id } } } }));
  assert.equal(isInCountry(country("Q214"), "SK"), true);
  assert.equal(isInCountry(country("Q30"), "SK"), false);
  assert.equal(isInCountry(country("Q30", "Q214"), "SK"), true);
  // Nothing is known about the country: the name decides.
  assert.equal(isInCountry(undefined, "SK"), true);
  assert.equal(isInCountry(country("Q30"), ""), true);
});
