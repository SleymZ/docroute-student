import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("/account puts the person first, then plans; the study profile is one optional card", () => {
  const view = read("src/app/account/AccountView.tsx");
  const hero = view.indexOf("<ProfileHero");
  const plans = view.indexOf('aria-labelledby="plans-title"');
  const move = view.indexOf("{moveCard}");
  const study = view.indexOf("<StudyCard");
  assert.ok(hero > 0 && hero < plans && plans < move && move < study);
  assert.match(view, /STUDY · OPTIONAL/);
  assert.doesNotMatch(view + read("src/app/account/page.tsx"), /Your applicant/);
  assert.match(read("src/app/account/page.tsx"), /title: "My profile"/);
});

test("profile card edits name, photo and description in place; a new account starts in edit mode", () => {
  const hero = read("src/components/ProfileHero.tsx");
  assert.match(hero, /useState\(!initialProfile\)/);
  assert.match(hero, /usePublicProfile\(userId, initialProfile\)/);
  assert.match(hero, /maxLength=\{storyLimits\.bio\.max\}/);
  assert.match(hero, /if \(await saveProfile\(event\)\) setEditing\(false\)/);
  // The person's own name and words are never run through translation.
  assert.match(hero, /<h1 id="profile-name" translate="no">\{shownName\}<\/h1>/);
  assert.match(hero, /className=\{styles\.bio\} translate="no"/);
  // The story editor shares the same logic.
  assert.match(read("src/components/PublicProfileEditor.tsx"), /usePublicProfile\(userId, initialProfile\)/);
});
