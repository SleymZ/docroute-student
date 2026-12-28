"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Search,
} from "lucide-react";

import { EmptyPage } from "@/components/page/EmptyPage";
import { PendingPrograms } from "./PendingPrograms";
import { UniversityImage } from "./UniversityImage";
import catalog from "@/data/universities.json";
import { programOptions } from "@/data/demo-destinations";
import {
  findPendingProgramGroups,
  pendingProgramGroups,
  pendingStatusLabel,
  type PendingProgramGroup,
} from "@/data/pending-programs";
import { answersFromProfile, fullPathHref } from "@/lib/full-path";
import { universityPhotos } from "@/data/university-photos";
import { verifiedPrograms } from "@/data/verified-programs";
import { topUniversities } from "@/data/top-universities";
import { topFieldRequirements } from "@/data/top-field-requirements";
import type { TopFieldKey } from "@/types/top-universities";
import { useApplicantProfile } from "@/hooks/useApplicantProfile";
import { formatPlanDate } from "@/lib/residence/deadlines";
import { languageName } from "@/lib/country-match-answers";
import { useSavedUniversities } from "@/hooks/useSavedUniversities";
import { createProfileSearchParams } from "@/lib/profile-query";
import { matchStatusLabels } from "@/lib/match-programs";
import {
  findRouteOptions,
  isRouteOption,
  profileForDestination,
} from "@/lib/route-options";
import { formatDegreeLevel } from "@/lib/profile-options";
import type { ProgramMatch } from "@/types/admission";

import { PageHead } from "@/components/page/PageHead";

import house from "./house/House.module.css";
import styles from "./UniversityResults.module.css";
import { flagSrc } from "@/lib/flags";
import { displayCountryName } from "@/lib/country-name";

const PAGE_SIZE = 8;

type UniversityResultsProps = {
  mode?: "explore" | "route";
  asOfDate?: string;
};

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// Top 100 rank by catalog id, shown as a badge on result cards.
const topRankByCatalogId = new Map(
  topUniversities
    .filter((entry) => entry.catalogId)
    .map((entry) => [entry.catalogId!, entry.rank] as const),
);

// Explore fields that have Top 100 entry requirements by field.
const topFieldByProgram: Record<string, TopFieldKey> = {
  Medicine: "medicine",
  Law: "law",
  "Economics & Business": "economics",
  "Computer Science": "computer-science",
};

function getWebsiteHost(website: string) {
  try {
    return new URL(website).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function UniversityResults({
  mode = "explore",
  asOfDate = "",
}: UniversityResultsProps) {
  const searchParams = useSearchParams();
  const requestedCountryCode =
    searchParams.get("country")?.toUpperCase() ?? "";
  const requestedProgram =
    searchParams.get("program") ?? "";
  // Explore links from the country match can ask for a teaching language
  // ("language=en"): each university then opens a programme taught in it.
  const requestedLanguage =
    searchParams.get("language")?.toLowerCase() ?? "";
  const profileState = useApplicantProfile(
    searchParams,
    {
      destinationCountryCode: requestedCountryCode,
      studyCategory: requestedProgram,
    },
    mode === "route",
  );
  const profile = mode === "route" ? profileState.profile : null;
  const countryCode =
    requestedCountryCode || profile?.destinationCountryCode || "";
  const selectedProgram =
    requestedProgram || profile?.studyCategory || "";

  const [query, setQuery] = useState("");
  // Explore: "all" | "verified". Route: "options" (destination country),
  // "europe" (other countries) or "all" (the whole country directory).
  const [scope, setScope] =
    useState<"all" | "verified" | "options" | "europe">(() =>
      mode === "route" ? "options" : "all",
    );
  const [visibleCount, setVisibleCount] =
    useState(PAGE_SIZE);
  const savedMemory = useSavedUniversities();
  const saved = savedMemory.values;

  // In Explore either filter may be left as "any" (empty); the personal
  // route flow always needs both.
  const anyCountry = mode === "explore" && !countryCode;
  const anyProgram = mode === "explore" && !selectedProgram;
  const validProgram =
    anyProgram || programOptions.includes(selectedProgram);
  const programLabel = selectedProgram || "this field";

  const verifiedCatalogHosts = useMemo(
    () =>
      new Set(
        verifiedPrograms
          .filter(
            (program) =>
              (anyCountry || program.countryCode === countryCode) &&
              (anyProgram || program.category === selectedProgram),
          )
          .map((program) => program.universityHost),
      ),
    [anyCountry, anyProgram, countryCode, selectedProgram],
  );

  // Route flow: every verified programme for the profile's field, degree
  // and intake (matched against the profile) and every coming-soon listing,
  // in the destination country and elsewhere in Europe.
  const routeOptions = useMemo(
    () =>
      mode === "route" && profile
        ? findRouteOptions(profile, verifiedPrograms, asOfDate)
        : null,
    [mode, profile, asOfDate],
  );

  // Programs whose approved rules for the intake are not published yet.
  const pendingGroups = useMemo(
    () =>
      routeOptions
        ? routeOptions.pending
        : findPendingProgramGroups({
            countryCode: anyCountry ? undefined : countryCode,
            category: anyProgram ? undefined : selectedProgram,
          }),
    [routeOptions, anyCountry, anyProgram, countryCode, selectedProgram],
  );

  const pendingById = useMemo(
    () =>
      new Map(
        pendingGroups.map((group) => [group.universityId, group.status] as const),
      ),
    [pendingGroups],
  );

  const pendingHosts = useMemo(
    () =>
      new Map(
        pendingGroups.map((group) => [group.universityHost, group.status] as const),
      ),
    [pendingGroups],
  );

  // One country: its whole directory. One field across Europe: only the
  // institutions where we hold something checked for that field (a verified
  // route, a coming-soon listing or Top 100 requirements by field).
  const countryUniversities = useMemo(() => {
    if (!anyCountry) {
      return catalog.universities.filter(
        (university) => university.countryCode === countryCode,
      );
    }
    const field = topFieldByProgram[selectedProgram];
    return catalog.universities.filter((university) => {
      const host = getWebsiteHost(university.website);
      if (verifiedCatalogHosts.has(host) || pendingHosts.has(host)) return true;
      const rank = topRankByCatalogId.get(university.id);
      const entry = rank && field ? topFieldRequirements[rank]?.[field] : undefined;
      return Boolean(entry?.url);
    });
  }, [anyCountry, countryCode, pendingHosts, selectedProgram, verifiedCatalogHosts]);

  const countryName = anyCountry
    ? "Europe"
    : catalog.universities.find((university) => university.countryCode === countryCode)
        ?.country ?? "";

  const verifiedByHost = useMemo(() => {
    const matchesByHost = new Map<string, ProgramMatch[]>();

    for (const match of routeOptions?.matches ?? []) {
      const existing =
        matchesByHost.get(match.program.universityHost) ?? [];

      existing.push(match);
      matchesByHost.set(match.program.universityHost, existing);
    }

    return matchesByHost;
  }, [routeOptions]);

  // Universities listed under a route tab: those with a verified option or
  // a coming-soon listing, in the destination country ("options") or in the
  // other countries ("europe").
  const routeUniversities = useMemo(() => {
    const pick = (inDestination: boolean) =>
      catalog.universities.filter((university) => {
        if ((university.countryCode === countryCode) !== inDestination) return false;
        const host = getWebsiteHost(university.website);
        return (
          (verifiedByHost.get(host) ?? []).some(isRouteOption) ||
          pendingHosts.has(host) ||
          pendingById.has(university.id)
        );
      });
    return mode === "route"
      ? { options: pick(true), europe: pick(false) }
      : { options: [], europe: [] };
  }, [mode, countryCode, verifiedByHost, pendingHosts, pendingById]);

  const universityResults = useMemo(() => {
    const normalizedQuery = normalize(query);

    const base =
      mode === "route" && scope === "options"
        ? routeUniversities.options
        : mode === "route" && scope === "europe"
          ? routeUniversities.europe
          : countryUniversities;

    return base
      .map((university) => {
        const host = getWebsiteHost(university.website);
        const matchingPrograms = (verifiedByHost.get(host) ?? []).filter(
          (match) => mode !== "route" || scope === "all" || isRouteOption(match),
        );

        return {
          ...university,
          matchingPrograms,
          pending: pendingHosts.get(host) ?? pendingById.get(university.id) ?? null,
          verified:
            mode === "route"
              ? matchingPrograms.length > 0
              : verifiedCatalogHosts.has(host),
        };
      })
      .filter((university) => {
        if (mode === "explore" && scope === "verified" && !university.verified) {
          return false;
        }

        const searchText = normalize(
          [
            university.name,
            university.country,
            university.region ?? "",
          ].join(" "),
        );

        return searchText.includes(normalizedQuery);
      })
      .sort(
        (a, b) =>
          Number(b.verified) - Number(a.verified) ||
          Number(b.matchingPrograms[0]?.status === "conditional") -
            Number(a.matchingPrograms[0]?.status === "conditional") ||
          Number(Boolean(b.pending)) - Number(Boolean(a.pending)) ||
          a.name.localeCompare(b.name),
      );
  }, [
    countryUniversities,
    routeUniversities,
    mode,
    pendingHosts,
    pendingById,
    query,
    scope,
    verifiedByHost,
    verifiedCatalogHosts,
  ]);

  const filterParams = () =>
    new URLSearchParams({
      ...(countryCode ? { country: countryCode } : {}),
      ...(selectedProgram ? { program: selectedProgram } : {}),
    });

  // The coming-soon listing a "Build my full path" button opens (the first
  // for the selected field when a university has several).
  const pendingPathGroup = (university: { id: string; website: string }) => {
    const host = getWebsiteHost(university.website);
    const sameUniversity = (group: PendingProgramGroup) =>
      group.universityId === university.id || group.universityHost === host;
    return (
      pendingGroups.find(sameUniversity) ??
      pendingProgramGroups.find(
        (group) =>
          sameUniversity(group) &&
          (!selectedProgram || group.category === selectedProgram),
      )
    );
  };

  const pendingUniversityHref = (universityId: string) => {
    const params = profile
      ? createProfileSearchParams(profile)
      : filterParams();
    params.set("flow", mode);
    params.delete("programId");
    return `/universities/${encodeURIComponent(universityId)}?${params.toString()}`;
  };

  const verifiedCount = countryUniversities.filter(
    (university) => {
      const host = getWebsiteHost(university.website);

      return mode === "route"
        ? verifiedByHost.has(host)
        : verifiedCatalogHosts.has(host);
    },
  ).length;
  const optionsCount = routeUniversities.options.length;
  const europeCount = routeUniversities.europe.length;
  const noRouteOptions = mode === "route" && scope === "options" && optionsCount === 0;

  if (mode === "route" && profileState.loading) {
    return (
      <div className={`${styles.page} ${styles.loading}`} role="status">
        Loading your saved profile…
      </div>
    );
  }

  if (mode === "route" && !profile) {
    const profileHref = countryCode && selectedProgram
      ? `/route/profile?${new URLSearchParams({
          country: countryCode,
          program: selectedProgram,
        }).toString()}`
      : "/route/profile";

    return (
      <EmptyPage
        title="Complete your applicant profile"
        text="Add your education, residence status, and languages to see personalised university matches."
        href={profileHref}
        action="Continue to profile"
      />
    );
  }

  const missingFilters =
    mode === "route"
      ? !countryCode || !selectedProgram
      : anyCountry && anyProgram;

  if (missingFilters || !validProgram || !countryName) {
    return (
      <EmptyPage
        title="Choose a country or a field"
        text="Then the list shows the universities there, the ones with checked admission rules first."
        href="/explore"
        action="Choose"
      />
    );
  }

  if (
    mode === "route" &&
    profile &&
    routeOptions &&
    routeOptions.matches.length === 0 &&
    routeOptions.pending.length === 0
  ) {
    const profileParams = createProfileSearchParams(profile);
    const directoryParams = new URLSearchParams({
      country: countryCode,
      program: selectedProgram,
    });

    return (
      <>
        <PageHead country={countryCode} unlit>
          <h1>No verified route matches this profile yet</h1>
          <p>
            Your profile is valid and remains saved. DocRoute only presents a
            personalised match after the program, degree and intake have been
            checked against an official university source.
          </p>
          <div className={styles.actions}>
            <Link href={`/route/profile?${profileParams.toString()}`} className="primary-button">
              Edit route choices
            </Link>
            <Link href={`/explore/universities?${directoryParams.toString()}`} className="secondary-button">
              Browse the public directory
            </Link>
          </div>
        </PageHead>
        {pendingGroups.length > 0 ? (
          <div className={styles.page}>
            <PendingPrograms
              groups={pendingGroups}
              universityHref={(group) => pendingUniversityHref(group.universityId)}
              pathAnswers={(group) => answersFromProfile(profile, group.countryCode)}
            />
          </div>
        ) : null}
      </>
    );
  }

  const resultsParams = profile
    ? createProfileSearchParams(profile)
    : filterParams();
  resultsParams.set("flow", mode);

  return (
    <>
      <PageHead country={anyCountry ? "CZ" : countryCode} thing="apply">
        <nav>
          <Link href="/explore">
            <ArrowLeft size={16} aria-hidden="true" />
            Explore
          </Link>
          <span>/</span>
          <span>{anyCountry ? "Any country" : countryName}</span>
          <span>/</span>
          <strong>{selectedProgram || "Any field"}</strong>
        </nav>
        <h1>
          {anyCountry ? (
            <>
              {selectedProgram} <span>across Europe</span>
            </>
          ) : (
            <>
              Universities in <span>{countryName}</span>
            </>
          )}
        </h1>
        <p>
          {mode === "route" ? (
            <>
              Faculties for your choice. Where the rules are checked, we have compared them with your education and your
              languages.
            </>
          ) : (
            anyCountry ? (
              <>
                Institutions in every country where we have checked something
                for <strong>{selectedProgram}</strong>: a verified route, a
                coming-soon listing or published entry requirements.
              </>
            ) : anyProgram ? (
              <>
                The whole directory for {countryName}, in every field. Open a
                university to see the programmes we have checked there.
              </>
            ) : (
              <>
                Browse the country directory for <strong>{selectedProgram}</strong>.
                Subject availability is only confirmed where official program data is available.
              </>
            )
          )}
        </p>
        {mode === "route" && (
          <p data-about="">
            <Image src={flagSrc(countryCode)} alt="" width={36} height={26} unoptimized />
            <span>
              <strong>{selectedProgram}</strong>
              <span>{formatDegreeLevel(profile!.degreeLevel)}</span>
              <span>{profile!.intake}</span>
            </span>
          </p>
        )}
      </PageHead>
      <div className={styles.page}>
        {mode === "route" && profile && (
          <section className={styles.profile} aria-label="What we compared">
            <dl>
              <div>
                <dt>Languages</dt>
                <dd>
                  {profile.languages.map((language, index) => (
                    <span key={`${language.code}-${index}`}>
                      <span>{languageName(language.code)}</span>{" "}
                      <span>{language.level === "native" ? "native" : language.level}</span>
                    </span>
                  ))}
                </dd>
              </div>
              <div>
                <dt>Education</dt>
                <dd>
                  {profile.degreeLevel === "master"
                    ? profile.educationStatus === "completed"
                      ? "Bachelor's degree completed"
                      : profile.educationStatus === "final-year"
                        ? "Final year of bachelor's"
                        : "Earlier in bachelor's degree"
                    : profile.educationStatus === "completed"
                      ? "Secondary school completed"
                      : profile.educationStatus === "final-year"
                        ? "Currently in final year"
                        : "Before final year"}
                </dd>
              </div>
            </dl>
            <Link href={`/route/profile?${resultsParams.toString()}`} className="secondary-button">
              Edit profile
            </Link>
          </section>
        )}

        {mode === "route" && profile && searchParams.get("quick") === "1" && (
          <section className={styles.quick}>
            <p>
              Based on your quick answers. Add grades, certificates and every language you know for an exact check.
            </p>
            <Link href={`/route/profile?${resultsParams.toString()}&full=1`} className="secondary-button">
              Complete my profile
            </Link>
          </section>
        )}

        <section className={styles.toolbar}>
          <label className={styles.search}>
            <Search size={18} aria-hidden="true" />

            <input
              type="search"
              aria-label="Search universities"
              placeholder="Search universities"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
            />
          </label>

          <div
            className={styles.scope}
            role="group"
            aria-label="Result type"
          >
            {mode === "route" ? (
              <>
                {(
                  [
                    ["options", `My options in ${countryName}`, optionsCount],
                    ["europe", "Other countries", europeCount],
                    ["all", "Whole directory", countryUniversities.length],
                  ] as const
                ).map(([value, label, count]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={scope === value}
                    onClick={() => {
                      setScope(value);
                      setVisibleCount(PAGE_SIZE);
                    }}
                  >
                    <span>{label}</span>
                    <b>{count}</b>
                  </button>
                ))}
              </>
            ) : (
              <>
                <button
                  type="button"
                  aria-pressed={scope === "all"}
                  onClick={() => {
                    setScope("all");
                    setVisibleCount(PAGE_SIZE);
                  }}
                >
                  <span>All institutions</span>
                  <b>{countryUniversities.length}</b>
                </button>

                <button
                  type="button"
                  disabled={verifiedCount === 0}
                  aria-pressed={scope === "verified"}
                  onClick={() => {
                    setScope("verified");
                    setVisibleCount(PAGE_SIZE);
                  }}
                >
                  <span>Verified program data</span>
                  <b>{verifiedCount}</b>
                </button>
              </>
            )}
          </div>
        </section>

        <p className={styles.note}>
          {mode === "route"
            ? `"Coming soon" means that the rules for this intake are not approved yet, so we have not compared them with your profile. As of ${formatPlanDate(asOfDate)}. The faculty alone decides on admission.`
            : anyCountry
              ? "Only institutions with checked information for this field are listed. Pick a country to see its complete directory."
              : "Verified program information is based on published admissions rules. Other institutions remain visible in the complete country directory."}
        </p>

        <p className={styles.note} data-error={savedMemory.error ? "true" : undefined}>
          <strong role="status">
            Showing {Math.min(visibleCount, universityResults.length)} of {universityResults.length}
          </strong>{" "}
          <span role={savedMemory.error ? "status" : undefined}>
            {savedMemory.loading
              ? "Loading saved universities…"
              : savedMemory.error
                ? "Account sync is temporarily unavailable. Your bookmarks are still saved on this device."
                : savedMemory.syncing
                  ? "Saving your bookmarks…"
                  : savedMemory.signedIn
                    ? "Bookmarks sync with your DocRoute account."
                    : "Bookmarks are saved on this device. Log in to sync them across devices."}
          </span>
        </p>

        <section
          className={styles.feed}
          aria-label="Universities"
        >
          {universityResults
            .slice(0, visibleCount)
            .map((university) => {
              const isSaved = saved.has(university.id);
              const firstMatch = university.matchingPrograms[0];
              const directoryPrograms = mode === "explore" ? verifiedPrograms.filter(
                (program) => program.universityHost === getWebsiteHost(university.website) &&
                  (anyProgram || program.category === selectedProgram),
              ) : [];
              const directoryProgram =
                directoryPrograms.find(
                  (program) =>
                    !requestedLanguage ||
                    program.instructionLanguages.some((language) => language.code === requestedLanguage),
                ) ?? directoryPrograms[0];
              // Catalog names come from an imported list and can be inaccurate
              // ("University of Zilinska"); prefer the name from checked data.
              const displayName =
                firstMatch?.program.universityName ??
                directoryProgram?.universityName ??
                pendingGroups.find(
                  (group) => group.universityId === university.id,
                )?.universityName ??
                university.name;
              // An option in another country is matched with that country as
              // the destination (and residence translated); the linked profile
              // must say the same, or the university page re-matches differently.
              const universityParams =
                mode === "route" && profile && university.countryCode !== countryCode
                  ? (() => {
                      const params = createProfileSearchParams(
                        profileForDestination(profile, university.countryCode),
                      );
                      params.set("flow", mode);
                      return params;
                    })()
                  : new URLSearchParams(resultsParams);

              if (firstMatch) {
                universityParams.set("programId", firstMatch.program.id);
              } else if (directoryProgram) {
                universityParams.set("programId", directoryProgram.id);
              }

              const universityHref = `/universities/${encodeURIComponent(
                university.id,
              )}?${universityParams.toString()}`;

              // The same sentence under every programme is said once.
              const shared =
                university.matchingPrograms.length > 1 &&
                university.matchingPrograms.every((match) => match.summary === firstMatch.summary)
                  ? firstMatch.summary
                  : null;
              const pathGroup = university.pending ? pendingPathGroup(university) : undefined;
              // In the directory: what is checked here and can still be met.
              const openPrograms = directoryPrograms.filter((program) => program.application.deadline >= asOfDate);
              const openDays = [...new Set(openPrograms.map((program) => program.application.deadline))].sort();

              return (
                <article key={university.id} className={styles.university}>
                  <Link href={universityHref} className={styles.photo} tabIndex={-1} aria-hidden="true">
                    <UniversityImage
                      name={displayName}
                      country={university.country}
                      countryCode={university.countryCode}
                      lit={university.verified}
                      photo={universityPhotos[university.id]}
                      creditLinks={false}
                    />
                  </Link>

                  <div className={styles.about}>
                    <div className={styles.name}>
                      <h2>
                        <Link href={universityHref}>{displayName}</Link>
                      </h2>
                      <button
                        type="button"
                        aria-label={isSaved ? `Remove ${displayName} from saved` : `Save ${displayName}`}
                        aria-pressed={isSaved}
                        className={styles.save}
                        onClick={() => savedMemory.toggle(university.id)}
                      >
                        <Bookmark size={19} fill={isSaved ? "currentColor" : "none"} aria-hidden="true" />
                      </button>
                    </div>

                    <p className={styles.facts}>
                      <span className={styles.place}>
                        <Image src={flagSrc(university.countryCode)} alt="" width={22} height={16} unoptimized />
                        <span>{displayCountryName(university.country)}</span>
                        {university.region ? <span>{university.region}</span> : null}
                      </span>
                      {university.verified ? (
                        <span className={styles.checked}>
                          <CheckCircle2 size={16} aria-hidden="true" />
                          <span>Program verified</span>
                        </span>
                      ) : university.pending ? (
                        <span title={pendingStatusLabel(university.pending)}>Coming soon</span>
                      ) : (
                        <span>{anyCountry ? "Requirements listed" : "Program review pending"}</span>
                      )}
                      {topRankByCatalogId.has(university.id) && (
                        <Link href={`/explore/top#rank-${topRankByCatalogId.get(university.id)}`}>
                          #{topRankByCatalogId.get(university.id)} in Europe&apos;s top 100
                        </Link>
                      )}
                    </p>

                    {university.matchingPrograms.length > 0 ? (
                      <>
                        {shared && <p className={styles.summary}>{shared}</p>}
                        <ul className={styles.programs}>
                          {university.matchingPrograms.map((match) => {
                            const programParams = new URLSearchParams(universityParams.toString());
                            programParams.set("programId", match.program.id);
                            const programHref = `/universities/${encodeURIComponent(
                              university.id,
                            )}?${programParams.toString()}`;

                            return (
                              <li key={match.program.id}>
                                <p className={`${house.plate} ${styles.day}`}>
                                  Apply by <strong>{formatPlanDate(match.program.application.deadline)}</strong>
                                </p>
                                <div className={styles.program}>
                                  <h3>{match.program.programName}</h3>
                                  <p className={styles.local}>{match.program.localProgramName}</p>
                                  {!shared && <p>{match.summary}</p>}
                                  {match.checks
                                    .filter((check) => check.status === "missing" || check.status === "unknown")
                                    .map((check) => (
                                      <p key={check.id}>
                                        <strong>{check.label}</strong>
                                        <br />
                                        <span>{check.detail}</span>
                                      </p>
                                    ))}
                                  <p className={styles.facts}>
                                    <span>
                                      {match.program.instructionLanguages.map((language, index) => (
                                        <span key={language.name}>
                                          {index > 0 ? ", " : null}
                                          <span>{language.name}</span>
                                        </span>
                                      ))}
                                    </span>
                                    <span>Documents for you: {match.requiredDocuments.length}</span>
                                  </p>
                                </div>
                                <p className={styles.status} data-status={match.status}>
                                  {matchStatusLabels[match.status]}
                                </p>
                                <Link href={programHref} className={`secondary-button ${styles.open}`}>
                                  {match.canBuildRoute ? "See my requirements" : "Review availability"}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    ) : openPrograms.length > 0 ? (
                      <ul className={styles.programs}>
                        {openDays.map((day) => (
                          <li key={day}>
                            <p className={`${house.plate} ${styles.day}`}>
                              Apply by <strong>{formatPlanDate(day)}</strong>
                            </p>
                            <p className={styles.names}>
                              {openPrograms
                                .filter((program) => program.application.deadline === day)
                                .map((program, index) => (
                                  <span key={program.id}>
                                    {index > 0 ? ", " : null}
                                    <span>{program.programName}</span>
                                  </span>
                                ))}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className={styles.summary}>
                        {university.pending && mode === "route"
                          ? university.pending === "rules-published"
                            ? `Coming soon: the faculty has published its ${programLabel} rules for ${profile?.intake ?? "the next intake"}, but DocRoute has not checked them against your profile yet. Open the university for a summary.`
                            : `Coming soon: the ${programLabel} rules for ${profile?.intake ?? "the next intake"} are not approved yet, so your profile has not been checked. Open the university to see last year's rules, for orientation.`
                          : university.pending === "rules-published"
                          ? "The faculty has published its rules for the next intake. Read our summary, or open the plan made from them."
                          : university.pending
                          ? "The admission rules for the next intake are not out yet. Open the university to see last year's rules, for orientation."
                          : mode === "route" && profile
                          ? `We have not yet verified a ${formatDegreeLevel(
                              profile.degreeLevel,
                            ).toLowerCase()} ${selectedProgram} programme here for the ${profile.intake} intake. The institution remains visible in the country directory.`
                          : university.verified
                          ? "We have read the admission rules here. Open the university to see them."
                          : anyProgram
                          ? "Open the university to see the programmes we have checked there."
                          : anyCountry
                          ? `Published ${selectedProgram} entry requirements are listed on the university page (Top 100).`
                          : `We have not yet verified whether this institution offers ${selectedProgram}. It is shown as part of the complete country directory.`}
                      </p>
                    )}

                    <div className={styles.actions}>
                      {pathGroup && (
                        <Link
                          href={fullPathHref(pathGroup.id, answersFromProfile(profile, university.countryCode))}
                          className="secondary-button"
                        >
                          {university.pending === "rules-published"
                            ? "Plan from the published rules"
                            : "Draft plan by last year's rules"}
                        </Link>
                      )}
                      {openPrograms.length > 0 ? (
                        <Link href={universityHref} className="secondary-button">
                          Rules and papers
                        </Link>
                      ) : (
                        <Link href={universityHref} className={styles.more}>
                          View university
                        </Link>
                      )}
                      <a href={university.website} target="_blank" rel="noopener noreferrer" className={styles.more}>
                        University website
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
        </section>

        {universityResults.length === 0 && (
          <div className={styles.empty}>
            <h2>{noRouteOptions ? `No options in ${countryName} yet` : "No universities found"}</h2>
            <p>{noRouteOptions ? "Your choices are saved. DocRoute has no verified or coming-soon programme for this subject, degree and intake in this country yet." : "Try changing the search or result type."}</p>
            {noRouteOptions && europeCount > 0 && (
              <button type="button" className="secondary-button" onClick={() => setScope("europe")}>
                Show options in other countries
              </button>
            )}
          </div>
        )}

        {visibleCount < universityResults.length && (
          <button
            type="button"
            className={`secondary-button ${styles.moreRows}`}
            onClick={() =>
              setVisibleCount(
                (current) => current + PAGE_SIZE,
              )
            }
          >
            Show more universities
          </button>
        )}
      </div>
    </>
  );
}
