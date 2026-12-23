import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bookmark, Compass, RotateCcw, Scale, Sparkles } from "lucide-react";

import { Header } from "@/components/Header";
import { CountryMatchQuiz } from "@/components/match/CountryMatchQuiz";
import { CountryMatchResults } from "@/components/match/CountryMatchResults";
import { prepareServerLocale } from "@/i18n/server";
import { signUpHref } from "@/lib/access";
import { decodeMatchAnswers, encodeMatchAnswers, matchPurposes, type MatchPurpose } from "@/lib/country-match-answers";
import { computeCountryMatch } from "@/lib/country-match";
import { pageMetadata } from "@/lib/page-metadata";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { saveMatchAnswers } from "./actions";

import accountStyles from "../account/AccountPage.module.css";
import styles from "@/components/match/CountryMatch.module.css";

// The country match for everyone (owner decision 2026-12-06): a guest
// answers, sees the three countries, and only an account saves them. The
// answers live in the address (?a=…), as the work route's do; nothing is
// stored until the person chooses "Save my countries", which goes through
// sign-up and back here with save=1. Signed-in people keep /account/match.

/** Only the empty quiz can be listed by search engines: answers live in
 *  the address. */
export async function generateMetadata({ searchParams }: MatchPageProps): Promise<Metadata> {
  return pageMetadata({
    path: "/match",
    title: "Which EU country should you move to? A five-question quiz",
    description:
      "Three EU countries for your move: the easiest to move to, the best fit for how you want to live, and the best all-round.",
    index: Object.keys(await searchParams).length === 0,
  });
}

type MatchPageProps = {
  searchParams: Promise<{
    a?: string | string[];
    save?: string | string[];
    purpose?: string | string[];
    edit?: string | string[];
    error?: string | string[];
  }>;
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function PublicMatchPage({ searchParams }: MatchPageProps) {
  await prepareServerLocale();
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

    // Signed in with nothing to show, save or edit here: their own quiz page.
    // Editing unsaved answers (?edit=…) stays here, so a person who just
    // signed up does not lose the quiz they completed.
    if (userId && !answers && !editing) {
      redirect(purpose ? `/account/match?edit=1&purpose=${purpose}` : "/account/match");
    }
  }

  if (answers) {
    const encoded = encodeMatchAnswers(answers);
    const saveTarget = `/match?a=${encoded}&save=1`;
    // Back from sign-up: the account exists, one click saves (a POST, so a
    // link alone never overwrites saved answers).
    const justSignedUp = Boolean(userId) && first(query.save) === "1";
    const saveFailed = first(query.error) === "save";
    const result = computeCountryMatch(answers);
    return (
      <main>
        <Header />
        <div className={`${accountStyles.page} ${styles.page}`}>
          <nav className={styles.breadcrumb}>
            <Link href="/">
              <ArrowLeft size={16} aria-hidden="true" />
              Home
            </Link>
          </nav>
          <header className={styles.hero}>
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
              <strong>{justSignedUp ? "Your account is ready" : "Not saved yet"}</strong>
              <p>
                {justSignedUp
                  ? "Save these three countries to your profile, so your route starts filled in."
                  : "Free account, email or Google. Your answers move to your profile, so your route starts filled in. Until then nothing is stored."}
              </p>
              {saveFailed && (
                <p className={styles.saveError} role="alert">
                  We could not save your answers. Please try again in a moment.
                </p>
              )}
            </div>
            {userId ? (
              <form action={saveMatchAnswers}>
                <input type="hidden" name="a" value={encoded} />
                <button type="submit" className={styles.primary}>
                  Save to my profile
                </button>
              </form>
            ) : (
              <Link href={signUpHref(saveTarget)} className={styles.primary}>
                Save my countries
              </Link>
            )}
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
        <nav className={styles.breadcrumb}>
          <Link href="/">
            <ArrowLeft size={16} aria-hidden="true" />
            Home
          </Link>
        </nav>
        <header className={styles.hero}>
          <h1>
            Where in the EU should you <span>move?</span>
          </h1>
          <p className={styles.heroLead}>
            Answer a few questions about your passport, languages, plans and how you like to live. We suggest three EU
            countries: the easiest to move to, the one that fits your lifestyle, and the best all-round.
          </p>
          <p className={styles.heroNote}>No account needed. Your answers are not stored unless you choose to save them.</p>
        </header>
        <div className={styles.publicLayout}>
          <CountryMatchQuiz userId={null} initial={editing} prefill={null} initialPurpose={purpose} />
          <aside className={styles.publicAside} aria-label="What you get">
            <ul>
              <li>
                <Compass size={20} aria-hidden="true" />
                <span>
                  <strong>Easiest to move to</strong>
                  From your passport, your plan and the routes DocRoute checked on official websites.
                </span>
              </li>
              <li>
                <Sparkles size={20} aria-hidden="true" />
                <span>
                  <strong>Fits how you want to live</strong>
                  Your answers compared with official Eurostat figures for every EU country.
                </span>
              </li>
              <li>
                <Scale size={20} aria-hidden="true" />
                <span>
                  <strong>Best all-round</strong>
                  A third country that balances both.
                </span>
              </li>
            </ul>
            <p className={styles.asideNote}>
              Each country says whether DocRoute has a checked route there or official links only.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}
