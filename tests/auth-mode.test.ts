import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { chooseAuthMode } from "../src/lib/auth-mode";
import { HAS_ACCOUNT_COOKIE } from "../src/lib/visited";
import { browserStorageItems } from "../src/data/legal";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("the page opens the tab the link asked for; a new visitor without one creates an account", () => {
  for (const requested of [undefined, "signup", "anything"]) {
    assert.equal(chooseAuthMode({ requested, hasAccount: false, linkError: false }), "signup", String(requested));
  }
  assert.equal(chooseAuthMode({ requested: "login", hasAccount: false, linkError: false }), "login");
});

test("someone who has an account here lands on Log in, unless a link asked for sign-up", () => {
  assert.equal(chooseAuthMode({ requested: "login", hasAccount: true, linkError: false }), "login");
  assert.equal(chooseAuthMode({ requested: undefined, hasAccount: true, linkError: false }), "login");
  assert.equal(chooseAuthMode({ requested: "signup", hasAccount: true, linkError: false }), "signup");
});

test("a broken sign-in link opens Log in, where its message makes sense", () => {
  assert.equal(chooseAuthMode({ requested: "login", hasAccount: false, linkError: true }), "login");
});

test("the has-account cookie is set by the proxy and the forms, and listed in the Cookie Policy", () => {
  const proxy = read("src/proxy.ts");
  assert.match(proxy, /signedIn === true && !request\.cookies\.has\(HAS_ACCOUNT_COOKIE\)/);
  assert.match(proxy, /response\.cookies\.set\(HAS_ACCOUNT_COOKIE/);
  const form = read("src/components/AuthScreen.tsx");
  assert.equal(form.match(/rememberAccountInBrowser\(\);/g)?.length, 2);
  const page = read("src/app/auth/page.tsx");
  assert.match(page, /chooseAuthMode\(/);
  assert.ok(browserStorageItems.some((item) => item.name === HAS_ACCOUNT_COOKIE));
});
