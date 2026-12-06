// Remembers that this browser has opened DocRoute before, so the entry page
// at / is shown only on the first visit. Strictly necessary: it only
// decides which page opens, holds no identifier and is listed in the
// Cookie Policy (src/data/legal.ts).
export const VISITED_COOKIE = "docroute-visited";
// One year, in seconds.
export const VISITED_MAX_AGE = 60 * 60 * 24 * 365;

/** Supabase keeps the session in `sb-<project>-auth-token`, possibly split
 *  into `.0`, `.1` …; the short-lived code verifier does not count. */
export function hasAuthCookie(names: readonly string[]) {
  return names.some((name) => /^sb-.+-auth-token(\.\d+)?$/.test(name));
}

// Remembers that someone has signed in or signed up in this browser, so
// the account page opens on "Log in" for them and on "Create account" for
// everyone else (owner request 2026-12-06: new visitors should not land on
// a log-in form they cannot use). Holds no identifier; listed in the Cookie
// Policy. Not httpOnly: the sign-up form sets it right after submitting,
// before the email is confirmed.
export const HAS_ACCOUNT_COOKIE = "docroute-has-account";
