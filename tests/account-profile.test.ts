import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("/account puts the person first, then what is kept; the study profile is one optional window", () => {
  const view = read("src/app/account/AccountView.tsx");
  const parts = ["<ProfileHero", "<RoutePlace", "<CountriesPlace", "<StudyPlace", "<StoryPlace", "<SavedUniversities", "<AccountDataControls"].map((part) =>
    view.indexOf(part),
  );
  assert.ok(parts.every((at, index) => at > (parts[index - 1] ?? 0)), String(parts));
  // A window is lit only when there is something in it.
  assert.equal(view.match(/ lit$| lit>/gm)?.length, 4);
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
  // The story editor shares the same logic; a photo alone does not send the
  // person on to the form of the story.
  assert.match(read("src/components/PublicProfileEditor.tsx"), /usePublicProfile\(userId, initialProfile, false\)/);
});
