import { HAS_ACCOUNT_COOKIE, VISITED_MAX_AGE } from "./visited";

export type AuthMode = "login" | "signup";

type AuthModeInput = {
  /** The `mode` in the address, if any. */
  requested?: string;
  /** This browser has signed in or signed up before (cookie or session). */
  hasAccount: boolean;
  /** The address carries a sign-in link error (from /auth/callback). */
  linkError: boolean;
};

/**
 * Which tab the account page opens on. "Create account" for anyone this
 * browser has never seen sign in, even when a link asked for "Log in"
 * (the header button, "Log in to like", My route…); "Log in" for people
 * who already have an account here or who come back from a sign-in link.
 * An explicit sign-up link always opens "Create account".
 */
export function chooseAuthMode({ requested, hasAccount, linkError }: AuthModeInput): AuthMode {
  if (requested === "signup") return "signup";
  if (hasAccount || linkError) return "login";
  return "signup";
}

/** Sets the has-account cookie from the browser (sign-up or log-in form). */
export function rememberAccountInBrowser() {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${HAS_ACCOUNT_COOKIE}=1; path=/; max-age=${VISITED_MAX_AGE}; samesite=lax${secure}`;
}
