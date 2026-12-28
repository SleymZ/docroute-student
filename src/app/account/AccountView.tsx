import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { AccountDataControls } from "@/components/AccountDataControls";
import { AccountSignOut } from "@/components/AccountSignOut";
import { ClosingList } from "@/components/ClosingList";
import { Header } from "@/components/Header";
import { Act, Place, Places } from "@/components/house/Places";
import { purposeThings, roleLabels } from "@/components/match/labels";
import page from "@/components/page/Page.module.css";
import { ProfileHero } from "@/components/ProfileHero";
import { regionName } from "@/data/region-names";
import { verifiedPrograms } from "@/data/verified-programs";
import type { Locale } from "@/i18n/config";
import type { RoutePurpose } from "@/lib/confirmed-route";
import { computeCountryMatch } from "@/lib/country-match";
import { upcomingFacultyDeadlines } from "@/lib/deadline-list";
import { flagSrc } from "@/lib/flags";
import { paint } from "@/lib/house";
import { matchPrograms } from "@/lib/match-programs";
import { formatDegreeLevel } from "@/lib/profile-options";
import { createProfileSearchParams } from "@/lib/profile-query";
import type { PublicProfile } from "@/lib/stories";
import type { SavedMoveProfile } from "@/lib/supabase/move-profile";
import type { ApplicantProfile } from "@/types/admission";

import styles from "./AccountPage.module.css";

/** What the account keeps, nothing yet, or an answer that did not come. */
type Kept<T> = T | null | "failed";

export type KeptRoute = {
  title: string;
  href: string;
  countryCode: string;
  purpose: RoutePurpose;
  done: number;
  total: number;
};

export type SavedUniversity = { id: string; name: string; countryCode: string };

const failedText = "Could not be loaded. Reload the page in a moment; nothing has been deleted.";

/**
 * /account (owner request 2026-12-07): the person first, then their plans.
 * What an account keeps stands on the same wall as four windows, lit where
 * there is something in them. The university (applicant) profile is one
 * optional window, because not everyone who makes a profile is applying to
 * a university.
 */
export function AccountView({
  userId,
  email,
  planLine,
  publicProfile,
  route,
  moveProfile,
  studyProfile,
  stories,
  savedUniversities,
  today,
  locale,
}: {
  userId: string;
  email: string;
  planLine: ReactNode;
  publicProfile: PublicProfile | null;
  route: Kept<KeptRoute>;
  moveProfile: Kept<SavedMoveProfile>;
  studyProfile: Kept<ApplicantProfile>;
  stories: Kept<number>;
  savedUniversities: Kept<SavedUniversity[]>;
  today: string;
  locale: Locale;
}) {
  return (
    <main>
      <Header />

      <div className={`wall ${styles.front}`} style={paint(route && route !== "failed" ? route.countryCode : "SK")}>
        <div className={styles.inside}>
          <ProfileHero userId={userId} initialProfile={publicProfile} />
          <Places>
            <RoutePlace route={route} />
            <CountriesPlace saved={moveProfile} />
            <StudyPlace profile={studyProfile} today={today} />
            <StoryPlace count={stories} />
          </Places>
        </div>
      </div>

      <div className={`page-container ${page.page}`}>
        <SavedUniversities universities={savedUniversities} today={today} locale={locale} />

        <section className={page.section} aria-labelledby="account-title">
          <h2 id="account-title">Your account</h2>
          <dl className={page.facts}>
            <div>
              <dt>Email</dt>
              <dd translate="no">{email}</dd>
              <dd>
                <AccountSignOut />
              </dd>
            </div>
            <div>
              <dt>Price</dt>
              <dd>{planLine}</dd>
            </div>
            <AccountDataControls />
          </dl>
        </section>
      </div>
    </main>
  );
}

function RoutePlace({ route }: { route: Kept<KeptRoute> }) {
  const place = { title: "My route", index: 0 };
  if (route === "failed") {
    return (
      <Place {...place} href={null} thing="file" lit={false}>
        <p>{failedText}</p>
      </Place>
    );
  }
  if (!route) {
    return (
      <Place {...place} href="/" thing="file" lit={false}>
        <p>A route you save waits here with its dates and your ticks.</p>
        <Act>Build my route</Act>
      </Place>
    );
  }
  return (
    <Place {...place} href={route.href} thing={purposeThings[route.purpose]} lit>
      <p>
        <strong>{route.title}</strong>
      </p>
      {route.total > 0 ? (
        <p>
          {route.done} of {route.total} steps done
        </p>
      ) : null}
      <Act>Open my route</Act>
    </Place>
  );
}

function CountriesPlace({ saved }: { saved: Kept<SavedMoveProfile> }) {
  const place = { title: "Three countries", thing: "official", index: 1 } as const;
  if (saved === "failed") {
    return (
      <Place {...place} href={null} lit={false}>
        <p>{failedText}</p>
      </Place>
    );
  }
  if (!saved) {
    return (
      <Place {...place} href="/account/match" lit={false}>
        <p>Not sure where to go? Answer a few questions and see which three countries suit you.</p>
        <Act>Find my country</Act>
      </Place>
    );
  }
  return (
    <Place
      {...place}
      href="/account/match"
      lit
      more={<Link href="/account/match?edit=1">Edit answers</Link>}
    >
      <ul className={styles.three}>
        {computeCountryMatch(saved.answers).picks.map((pick) => (
          <li key={pick.code}>
            <Image src={flagSrc(pick.code)} alt="" width={26} height={19} unoptimized />
            <strong>{pick.name}</strong>
            <span>{roleLabels[pick.role]}</span>
          </li>
        ))}
      </ul>
      <Act>See why</Act>
    </Place>
  );
}

function StudyPlace({ profile, today }: { profile: Kept<ApplicantProfile>; today: string }) {
  const place = { title: "Study profile", thing: "apply", index: 2 } as const;
  if (profile === "failed") {
    return (
      <Place {...place} href={null} lit={false}>
        <p>{failedText}</p>
      </Place>
    );
  }
  if (!profile) {
    return (
      <Place {...place} href="/explore" lit={false}>
        <p>Only if you apply to a university: your school, grades and languages, and we show what fits.</p>
        <Act>Find universities</Act>
      </Place>
    );
  }
  const params = createProfileSearchParams(profile);
  const matches = matchPrograms(profile, verifiedPrograms, today);
  const ready = matches.filter((match) => match.canBuildRoute).length;
  return (
    <Place
      {...place}
      href={`/route/universities?${params.toString()}`}
      lit
      more={<Link href={`/route/profile?${params.toString()}`}>Edit study profile</Link>}
    >
      <p>
        <strong>{profile.studyCategory}</strong>
      </p>
      <p>
        <span>{regionName(profile.destinationCountryCode)}</span>, <span>{formatDegreeLevel(profile.degreeLevel)}</span>,{" "}
        <span translate="no">{profile.intake}</span>
      </p>
      {matches.length ? (
        <p>
          Checked programmes: {matches.length}, ready for a route: {ready}
        </p>
      ) : (
        <p>We have not checked programmes in this field yet.</p>
      )}
      <Act>See my universities</Act>
    </Place>
  );
}

function StoryPlace({ count }: { count: Kept<number> }) {
  const place = { title: "My story", thing: "civil", index: 3 } as const;
  if (count === "failed") {
    return (
      <Place {...place} href={null} lit={false}>
        <p>{failedText}</p>
      </Place>
    );
  }
  if (!count) {
    return (
      <Place {...place} href="/stories/new" lit={false}>
        <p>Moved already? Tell the next person what you applied for and how long it took.</p>
        <Act>Share your story</Act>
      </Place>
    );
  }
  return (
    <Place {...place} href="/stories/new#your-stories" lit>
      <p>
        <strong>Stories: {count}</strong>
      </p>
      <p>You can change or delete them at any time.</p>
      <Act>See my stories</Act>
    </Place>
  );
}

/** Saved universities: those with an open application first, by their next
 *  last day; the others as a plain list. */
function SavedUniversities({
  universities,
  today,
  locale,
}: {
  universities: Kept<SavedUniversity[]>;
  today: string;
  locale: Locale;
}) {
  const saved = universities === "failed" || !universities ? [] : universities;
  const ids = new Set(saved.map((university) => university.id));
  const seen = new Set<string>();
  const open = upcomingFacultyDeadlines(
    verifiedPrograms.filter((program) => ids.has(program.universityId)),
    today,
  ).filter((row) => !seen.has(row.universityId) && seen.add(row.universityId));
  const rest = saved.filter((university) => !seen.has(university.id));

  return (
    <section className={page.section} aria-labelledby="saved-title">
      <div className={page.text}>
        <h2 id="saved-title">Saved universities</h2>
        {universities === "failed" ? (
          <p>{failedText}</p>
        ) : saved.length === 0 ? (
          <p>Press the bookmark beside a university and it will wait here with its last day to apply.</p>
        ) : open.length ? (
          <p>The next last day to apply at each of them, with the programmes it is for.</p>
        ) : null}
      </div>
      {open.length ? <ClosingList rows={open} locale={locale} /> : null}
      {rest.length ? (
        <>
          <p className={styles.note}>
            We know no open last day for these. Look at the page of the university.
          </p>
          <ul className={styles.rest}>
            {rest.map((university) => (
              <li key={university.id}>
                <Link href={`/universities/${encodeURIComponent(university.id)}`}>
                  <Image src={flagSrc(university.countryCode)} alt="" width={24} height={18} unoptimized />
                  <span translate="no">{university.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {universities !== "failed" && saved.length === 0 ? (
        <Link href="/explore/universities" className="secondary-button">
          Browse universities
        </Link>
      ) : null}
    </section>
  );
}
