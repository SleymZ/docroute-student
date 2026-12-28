import { HAS_ACCOUNT_COOKIE, ACCOUNT_COOKIE_MAX_AGE } from "./visited";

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
 * Which tab the account page opens on: the one the link asked for. Without
 * a word in the address, "Log in" for people who already have an account
 * here or who come back from a sign-in link, "Create account" for the rest.
 * (Until the relaunch of 2026-12-23 "Log in" opened "Create account" for
 * new visitors, because the whole site needed an account.)
 */
export function chooseAuthMode({ requested, hasAccount, linkError }: AuthModeInput): AuthMode {
  if (requested === "signup") return "signup";
  if (requested === "login" || hasAccount || linkError) return "login";
  return "signup";
}

/** Sets the has-account cookie from the browser (sign-up or log-in form). */
export function rememberAccountInBrowser() {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${HAS_ACCOUNT_COOKIE}=1; path=/; max-age=${ACCOUNT_COOKIE_MAX_AGE}; samesite=lax${secure}`;
}
