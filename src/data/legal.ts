/**
 * Facts about who runs DocRoute and on what terms. The Terms of Use,
 * Privacy Policy, Cookie Policy and footer all read from here, so a change
 * (a new contact address, a business registration, paid features) is made
 * once and shows everywhere.
 */

export const legalInfo = {
  /**
   * The operator is not named on the site during the free beta. Once
   * DocRoute sells anything, the name (or business name), IČO and address
   * must be published (Act 22/2004 § 4 and consumer law).
   */
  operatorDescription: "a private individual living in Slovakia",
  /** Country where the operator lives; Slovak law applies. */
  operatorCountry: "Slovakia",
  /**
   * Address for questions, data requests and complaints (owner decision
   * 2026-11-08). Set it to null to fall back to GitHub issues.
   */
  contactEmail: "docroutestu@gmail.com" as string | null,
  contactFallbackUrl: "https://github.com/SleymZ/docroute-student/issues",
  /**
   * DocRoute is run by a private individual as a free, non-commercial
   * beta. There is no business registration (no IČO) and no payment of any
   * kind. When that changes, the terms must be updated before any payment
   * is taken.
   */
  isCommercial: false,
  /** Minimum age to create an account (GDPR digital-consent age in Slovakia). */
  minimumAccountAge: 16,
  /** Date the current versions of the documents take effect. */
  termsUpdated: "2026-12-23",
  privacyUpdated: "2026-12-28",
  cookiesUpdated: "2026-12-28",
  /** Slovak data protection authority, where anyone can complain. */
  supervisoryAuthority: {
    name: "Office for Personal Data Protection of the Slovak Republic (Úrad na ochranu osobných údajov SR)",
    address: "Hraničná 12, 820 07 Bratislava 27, Slovakia",
    url: "https://dataprotection.gov.sk",
  },
} as const;

export const legalPages = [
  { href: "/terms", label: "Terms of Use" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/cookies", label: "Cookies" },
] as const;

/**
 * Everything DocRoute keeps in the browser. Only strictly necessary items:
 * no advertising or third-party tracking (visit statistics store nothing
 * on the device). The Cookie Policy
 * renders this list, so it must stay in sync with the code (tests check the
 * keys against the source).
 */
export const browserStorageItems = [
  {
    name: "sb-<project>-auth-token (may be split into .0, .1 …)",
    kind: "Cookie (first-party)",
    purpose:
      "Keeps you signed in and lets the server load your own profile. Set only when you sign in.",
    duration: "Until you sign out; at most 400 days",
  },
  {
    name: "sb-<project>-auth-token-code-verifier",
    kind: "Cookie (first-party)",
    purpose:
      "Protects the sign-in with Google or an email link from being hijacked. Used only during sign-in.",
    duration: "Removed once sign-in finishes",
  },
  {
    name: "docroute-lang",
    kind: "Cookie (first-party)",
    purpose:
      "Remembers the site language you chose, or the language of the address you opened (for example /ru). Holds no identifier.",
    duration: "One year",
  },
  {
    name: "docroute-has-account",
    kind: "Cookie (first-party)",
    purpose:
      "Remembers that someone has signed in or created an account in this browser, so the account page opens on Log in instead of Create account. Holds no identifier.",
    duration: "One year",
  },
  {
    name: "docroute-theme",
    kind: "Local storage",
    purpose: "Remembers light or dark mode if you choose one.",
    duration: "Until you clear site data",
  },
  {
    name: "docroute:saved-universities:… and docroute:route-progress:…",
    kind: "Local storage",
    purpose:
      "Remembers universities you saved and route tasks you ticked off, on this device, when you are not signed in.",
    duration: "Until you clear site data or sign in (then moved to your account)",
  },
  {
    name: "docroute:papers",
    kind: "Local storage",
    purpose:
      "Remembers the papers you ticked and their dates on the paper check, on this device only. They are never sent to us.",
    duration: "Until you clear them on that page or clear site data",
  },
  {
    name: "docroute-cookie-consent",
    kind: "Local storage",
    purpose:
      "Remembers your cookie choice (accept all or necessary only) so we do not ask again.",
    duration: "Until you clear site data or change your choice",
  },
] as const;

/** Where people reach the operator: the mailbox once it exists. */
export const contact = legalInfo.contactEmail
  ? {
      href: `mailto:${legalInfo.contactEmail}`,
      label: legalInfo.contactEmail,
      isEmail: true,
    }
  : {
      href: legalInfo.contactFallbackUrl,
      label: "GitHub (DocRoute issues)",
      isEmail: false,
    };

/** DocRoute's own social accounts (owner, 2026-11-18). The operator is not
 *  named on the site; these are the brand accounts. */
export const socialLinks = [
  { network: "Instagram", handle: "@docroute_en", href: "https://www.instagram.com/docroute_en/" },
  { network: "TikTok", handle: "@docrouteen", href: "https://www.tiktok.com/@docrouteen" },
] as const;
