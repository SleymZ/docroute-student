import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bookmark, RotateCcw } from "lucide-react";

import { AccountBackdrop } from "../account/AccountBackdrop";
import { Header } from "@/components/Header";
import { CountryMatchQuiz } from "@/components/match/CountryMatchQuiz";
import { CountryMatchResults } from "@/components/match/CountryMatchResults";
import { signUpHref } from "@/lib/access";
import { decodeMatchAnswers, encodeMatchAnswers, matchPurposes, type MatchPurpose } from "@/lib/country-match-answers";
import { computeCountryMatch } from "@/lib/country-match";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { saveMoveProfile } from "@/lib/supabase/move-profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import accountStyles from "../account/AccountPage.module.css";
import styles from "@/components/match/CountryMatch.module.css";

// The country match for everyone (owner decision 2026-12-06): a guest
// answers, sees the three countries, and only an account saves them. The
// answers live in the address (?a=…), as the work route's do; nothing is
// stored until the person chooses "Save my countries", which goes through
// sign-up and back here with save=1. Signed-in people keep /account/match.

export const metadata: Metadata = {
  title: "Find your EU country",
  description: "Three EU countries for your move: the easiest to move to, the best fit for how you want to live, and the best all-round.",
  robots: { index: false, follow: false },
};

type MatchPageProps = {
  searchParams: Promise<{ a?: string | string[]; save?: string | string[]; purpose?: string | string[]; edit?: string | string[] }>;
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function PublicMatchPage({ searchParams }: MatchPageProps) {
  const query = await searchParams;
  const answers = decodeMatchAnswers(first(query.a));
  const editing = decodeMatchAnswers(first(query.edit));
  const rawPurpose = first(query.purpose);
  const purpose = (matchPurposes as readonly string[]).includes(rawPurpose ?? "") ? (rawPurpose as MatchPurpose) : null;

  let userId: string | null = null;
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;

    if (userId && answers && first(query.save) === "1") {
      let saved = true;
      try {
        await saveMoveProfile(supabase, userId, answers);
      } catch {
        saved = false;
      }
      if (saved) redirect("/account/match");
    }
    // Signed in, nothing to show or save here: their own quiz page.
    if (userId && !answers) redirect(editing || purpose ? "/account/match?edit=1" : "/account/match");
  }

  if (answers) {
    const encoded = encodeMatchAnswers(answers);
    const saveTarget = `/match?a=${encoded}&save=1`;
    const result = computeCountryMatch(answers);
    return (
      <main>
        <Header />
        <div className={`${accountStyles.page} ${styles.page}`}>
          <AccountBackdrop />
          <nav className={styles.breadcrumb}>
            <Link href="/home">
              <ArrowLeft size={16} aria-hidden="true" />
              Home
            </Link>
          </nav>
          <header className={styles.hero}>
            <p className={styles.eyebrow}>COUNTRY MATCH</p>
            <h1>
              Your three EU <span>countries.</span>
            </h1>
            <p className={styles.heroLead}>
              One where the move is easiest, one that fits how you want to live, and one that balances both. Open each
              to see why and what to do next.
            </p>
            <Link href={`/match?edit=${encoded}`} className={styles.retake}>
              <RotateCcw size={16} aria-hidden="true" />
              Change answers
            </Link>
          </header>
          <section className={styles.savePanel} aria-label="Save">
            <Bookmark size={22} aria-hidden="true" />
            <div>
              <strong>Save my countries</strong>
              <p>
                Free account, email or Google. Your answers move to your profile, so your route starts filled in. Until
                then nothing is stored.
              </p>
            </div>
            <Link href={userId ? saveTarget : signUpHref(saveTarget)} className={styles.primary}>
              {userId ? "Save to my profile" : "Save my countries"}
            </Link>
          </section>
          <CountryMatchResults result={result} answers={answers} updatedAt={null} editHref={`/match?edit=${encoded}`} />
        </div>
      </main>
    );
  }

  return (
    <main>
      <Header />
      <div className={`${accountStyles.page} ${styles.page}`}>
        <AccountBackdrop />
        <nav className={styles.breadcrumb}>
          <Link href="/home">
            <ArrowLeft size={16} aria-hidden="true" />
            Home
          </Link>
        </nav>
        <header className={styles.hero}>
          <p className={styles.eyebrow}>COUNTRY MATCH · 5 SHORT STEPS</p>
          <h1>
            Where in the EU should you <span>move?</span>
          </h1>
          <p className={styles.heroLead}>
            Answer a few questions about your passport, languages, plans and how you like to live. We suggest three EU
            countries: the easiest to move to, the one that fits your lifestyle, and the best all-round.
          </p>
          <p className={styles.heroNote}>No account needed. Your answers are not stored unless you choose to save them.</p>
        </header>
        <CountryMatchQuiz userId={null} initial={editing} prefill={null} initialPurpose={purpose} />
      </div>
    </main>
  );
}
