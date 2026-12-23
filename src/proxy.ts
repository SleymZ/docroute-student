import { NextResponse, type NextRequest } from "next/server";

import { plannerDestinationCodes } from "@/data/demo-destinations";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_HEADER,
  LOCALE_MAX_AGE,
  localeFromPath,
  stripLocalePrefix,
} from "@/i18n/config";
import { needsAccount, signUpHref } from "@/lib/access";
import { updateSupabaseSession } from "@/lib/supabase/proxy";
import { ACCOUNT_COOKIE_MAX_AGE, HAS_ACCOUNT_COOKIE } from "@/lib/visited";

/** The old home page's address, with its answers in the new names. */
function homeRedirect(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/";
  const params = url.searchParams;
  const purpose = params.get("purpose");
  const destination = plannerDestinationCodes[params.get("destination") ?? ""];
  const program = params.get("program");
  for (const old of ["purpose", "destination", "program"]) params.delete(old);
  if (purpose) params.set("for", purpose);
  if (destination) params.set("to", destination);
  if (program) params.set("field", program);
  return NextResponse.redirect(url, 308);
}

export async function proxy(request: NextRequest) {
  // Supabase sends the sign-in code to its "Site URL" (the bare domain)
  // when the requested /auth/callback address is not on its redirect allow
  // list. Finish the sign-in there instead of dropping the code.
  const { pathname: address, searchParams } = request.nextUrl;
  if ((address === "/" || address === "/home") && searchParams.has("code") && !searchParams.has("error")) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    url.search = "";
    url.searchParams.set("code", searchParams.get("code")!);
    url.searchParams.set("next", "/");
    return NextResponse.redirect(url);
  }

  // One home page since the relaunch of 2026-12-23: the entry page and
  // /home became the timetable at /.
  if (address === "/home") return homeRedirect(request);

  // English has no prefix: /en/deadlines is /deadlines.
  if (address === `/${DEFAULT_LOCALE}` || address.startsWith(`/${DEFAULT_LOCALE}/`)) {
    const url = request.nextUrl.clone();
    url.pathname = address.slice(DEFAULT_LOCALE.length + 1) || "/";
    return NextResponse.redirect(url, 308);
  }

  // /ru/deadlines shows /deadlines in Russian: the page reads the language
  // from the header (src/i18n/server.ts), later pages from the cookie.
  const locale = localeFromPath(address);
  const pathname = stripLocalePrefix(address);

  const { response, signedIn } = await updateSupabaseSession(request, () => {
    if (!locale) return NextResponse.next({ request });
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    const headers = new Headers(request.headers);
    headers.set(LOCALE_HEADER, locale);
    return NextResponse.rewrite(url, { request: { headers } });
  });
  const secure = request.nextUrl.protocol === "https:";
  const languageCookie = {
    path: "/",
    maxAge: LOCALE_MAX_AGE,
    sameSite: "lax",
    secure,
  } as const;

  // My route, the saved move profile and writing a story need an account
  // (docs/ACCESS.md). Send guests to sign-up and back to the same page
  // afterwards. Without a reachable Supabase (signedIn null) nothing is
  // blocked.
  if (signedIn === false && needsAccount(pathname)) {
    const target = new URL(signUpHref(`${pathname}${request.nextUrl.search}`), request.nextUrl);
    const redirect = NextResponse.redirect(target);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    if (locale) redirect.cookies.set(LOCALE_COOKIE, locale, languageCookie);
    return redirect;
  }

  if (locale && request.cookies.get(LOCALE_COOKIE)?.value !== locale) {
    response.cookies.set(LOCALE_COOKIE, locale, languageCookie);
  }
  // Signed in at least once in this browser: the account page will open on
  // "Log in" next time (src/lib/auth-mode.ts).
  if (signedIn === true && !request.cookies.has(HAS_ACCOUNT_COOKIE)) {
    response.cookies.set(HAS_ACCOUNT_COOKIE, "1", {
      path: "/",
      maxAge: ACCOUNT_COOKIE_MAX_AGE,
      sameSite: "lax",
      httpOnly: false,
      secure,
    });
  }
  return response;
}

export const config = {
  matcher: [
    // Image lookup APIs are public and cached, and the Whop webhook, the
    // /go short links, the calendar file and the share picture have no
    // visitor session; they skip the Supabase round trip.
    "/((?!_next/static|_next/image|favicon.ico|api/university-image|api/country-image|api/timetable-image|api/webhooks|go/|timetable.ics|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
