import type { Metadata } from "next";
import { cookies } from "next/headers";

import { AuthScreen } from "@/components/AuthScreen";
import { prepareServerLocale } from "@/i18n/server";
import { linkErrorMessage } from "@/lib/auth-errors";
import { chooseAuthMode } from "@/lib/auth-mode";
import { translatedMetadata } from "@/lib/page-metadata";
import { hasAuthCookie, HAS_ACCOUNT_COOKIE } from "@/lib/visited";

const metadata: Metadata = {
  title: "Account",
  description:
    "Create your DocRoute account or return to your saved university application routes.",
  robots: {
    index: false,
    follow: false,
  },
};

export function generateMetadata() {
  return translatedMetadata(metadata);
}

type AuthPageProps = {
  searchParams: Promise<{
    mode?: string | string[];
    next?: string | string[];
    error?: string | string[];
  }>;
};

export default async function AuthPage({
  searchParams,
}: AuthPageProps) {
  await prepareServerLocale();
  const query = await searchParams;
  const rawMode = Array.isArray(query.mode)
    ? query.mode[0]
    : query.mode;
  const rawNext = Array.isArray(query.next)
    ? query.next[0]
    : query.next;
  const rawError = Array.isArray(query.error)
    ? query.error[0]
    : query.error;

  const cookieNames = (await cookies()).getAll().map((cookie) => cookie.name);
  const initialMode = chooseAuthMode({
    requested: rawMode,
    hasAccount: cookieNames.includes(HAS_ACCOUNT_COOKIE) || hasAuthCookie(cookieNames),
    linkError: Boolean(rawError),
  });

  return (
    <AuthScreen
      // "Log in" in the header while "Create account" is open changes only
      // the address: start the form again for the mode asked for.
      key={initialMode}
      initialMode={initialMode}
      nextPath={rawNext}
      initialMessage={linkErrorMessage(rawError)}
    />
  );
}
