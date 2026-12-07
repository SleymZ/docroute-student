import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  Bookmark,
  CircleDashed,
  GraduationCap,
  Mail,
  ShieldCheck,
} from "lucide-react";

import { AccountBackdrop } from "./AccountBackdrop";
import { AccountDataControls } from "@/components/AccountDataControls";
import { AccountSignOut } from "@/components/AccountSignOut";
import { Header } from "@/components/Header";
import { ProfileHero } from "@/components/ProfileHero";
import catalog from "@/data/universities.json";
import { verifiedPrograms } from "@/data/verified-programs";
import { getAdmissionDate } from "@/lib/admission-date";
import { flagSrc } from "@/lib/flags";
import { matchPrograms } from "@/lib/match-programs";
import { formatDegreeLevel } from "@/lib/profile-options";
import { createProfileSearchParams } from "@/lib/profile-query";
import type { PublicProfile } from "@/lib/stories";
import type { ApplicantProfile } from "@/types/admission";

import styles from "./AccountPage.module.css";

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

function countryName(code: string) {
  if (code === "ZZ") return "Other country";
  return (
    catalog.universities.find((university) => university.countryCode === code)
      ?.country ??
    regionNames.of(code) ??
    code
  );
}

function CountryValue({ code }: { code: string }) {
  return (
    <span className={styles.countryValue}>
      {code !== "ZZ" && (
        <Image
          src={flagSrc(code)}
          alt=""
          width={20}
          height={15}
          unoptimized
        />
      )}
      {countryName(code)}
    </span>
  );
}

export type SavedUniversity = { id: string; name: string; country: string; countryCode: string };

/**
 * /account (owner request 2026-12-07): the person first — photo, name and a
 * few words about them — then their plans. The country match is open to
 * every purpose; the university (applicant) profile is one optional card,
 * because not everyone who makes a profile is applying to a university.
 */
export function AccountView({
  userId,
  email,
  planLine,
  publicProfile,
  moveCard,
  studyProfile,
  studyProfileError,
  savedUniversities,
  savedAvailable,
}: {
  userId: string;
  email: string;
  planLine: ReactNode;
  publicProfile: PublicProfile | null;
  moveCard: ReactNode;
  studyProfile: ApplicantProfile | null;
  studyProfileError: boolean;
  savedUniversities: SavedUniversity[];
  savedAvailable: boolean;
}) {
  const account = (
    <>
      <span className={styles.accountEmail}>
        <Mail size={15} aria-hidden="true" />
        {email}
      </span>
      {planLine}
      <span className={styles.accountSignOut}>
        <AccountSignOut />
      </span>
    </>
  );

  return (
    <main>
      <Header />

      <div className={styles.page}>
        <AccountBackdrop />

        <ProfileHero userId={userId} initialProfile={publicProfile} account={account} />

        <section className={styles.plans} aria-labelledby="plans-title">
          <div className={styles.plansIntro}>
            <p className={styles.eyebrow}>YOUR PLANS</p>
            <h2 id="plans-title">Fill in only what you need</h2>
            <p>
              Moving for study, work, family or business? Find your countries
              first. Add a study profile only if you are applying to a
              university.
            </p>
          </div>

          {moveCard}

          <div className={styles.planGrid}>
            <StudyCard profile={studyProfile} error={studyProfileError} />
            {savedAvailable && savedUniversities.length > 0 && (
              <SavedCard universities={savedUniversities} />
            )}
          </div>
        </section>

        <AccountDataControls />
      </div>
    </main>
  );
}

function StudyCard({ profile, error }: { profile: ApplicantProfile | null; error: boolean }) {
  if (error) {
    return (
      <section className={styles.planCard}>
        <span className={styles.planIcon}>
          <GraduationCap size={20} aria-hidden="true" />
        </span>
        <p className={styles.eyebrow}>STUDY PROFILE</p>
        <h3>Your study profile could not be loaded</h3>
        <p>The account service did not respond. Reload the page in a moment; nothing has been deleted.</p>
      </section>
    );
  }

  if (!profile) {
    return (
      <section className={styles.planCard}>
        <span className={styles.planIcon}>
          <GraduationCap size={20} aria-hidden="true" />
        </span>
        <p className={styles.eyebrow}>STUDY · OPTIONAL</p>
        <h3>Applying to a university?</h3>
        <p>
          Pick a programme and answer a few quick questions. We show which
          universities fit and what you still need.
        </p>
        <div className={styles.planActions}>
          <Link href="/home#route-builder" className={styles.secondaryAction}>
            Find universities
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  const params = createProfileSearchParams(profile);
  const matches = matchPrograms(profile, verifiedPrograms, getAdmissionDate());
  const ready = matches.filter((match) => match.canBuildRoute).length;
  const studyLanguages = profile.languages.filter((language) => language.willingToStudyIn);

  return (
    <section className={styles.planCard}>
      <span className={styles.planIcon}>
        <GraduationCap size={20} aria-hidden="true" />
      </span>
      <p className={styles.eyebrow}>STUDY PROFILE</p>
      <h3>{profile.studyCategory}</h3>
      <p className={styles.planMeta}>
        <CountryValue code={profile.destinationCountryCode} />
        <span>
          {formatDegreeLevel(profile.degreeLevel)} · {profile.intake}
        </span>
      </p>
      {studyLanguages.length > 0 && (
        <ul className={styles.planChips} aria-label="Study languages">
          {studyLanguages.map((language) => (
            <li key={language.code}>
              {language.code.toUpperCase()} {language.level === "native" ? "Native" : language.level}
            </li>
          ))}
        </ul>
      )}
      <p className={styles.planStatus} data-tone={matches.length ? "ok" : "warn"}>
        {matches.length ? (
          <>
            <ShieldCheck size={15} aria-hidden="true" />
            Verified programmes: {matches.length} · ready for a route: {ready}
          </>
        ) : (
          <>
            <CircleDashed size={15} aria-hidden="true" />
            No verified rules for this field yet
          </>
        )}
      </p>
      <div className={styles.planActions}>
        <Link href={`/route/universities?${params.toString()}`} className={styles.primaryAction}>
          See my universities
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <Link href={`/route/profile?${params.toString()}`} className={styles.secondaryAction}>
          Edit study profile
        </Link>
      </div>
    </section>
  );
}

function SavedCard({ universities }: { universities: SavedUniversity[] }) {
  return (
    <section className={styles.planCard}>
      <span className={styles.planIcon}>
        <Bookmark size={20} aria-hidden="true" />
      </span>
      <p className={styles.eyebrow}>SHORTLIST</p>
      <h3>Saved universities</h3>
      <ul className={styles.savedList}>
        {universities.map((university) => (
          <li key={university.id}>
            <Link href={`/universities/${encodeURIComponent(university.id)}`}>
              <Image src={flagSrc(university.countryCode)} alt="" width={22} height={16} unoptimized />
              <span>
                <strong>{university.name}</strong>
                <small>{university.country}</small>
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
