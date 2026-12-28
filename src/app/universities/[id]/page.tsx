import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ArrowLeft, ArrowUpRight, CheckCircle2 } from "lucide-react";

import { Header } from "@/components/Header";
import { UniversityImage } from "@/components/UniversityImage";
import { PendingPrograms } from "@/components/PendingPrograms";
import { RequirementOverview } from "@/components/RequirementOverview";
import { answersFromProfile, fullPathHref } from "@/lib/full-path";
import { findPendingProgramGroups } from "@/data/pending-programs";
import catalog from "@/data/universities.json";
import { topRankingSource, topUniversities } from "@/data/top-universities";
import { topComputerScience } from "@/data/top-computer-science";
import { topFieldRequirements } from "@/data/top-field-requirements";
import { topAdmissionRequirements } from "@/data/top-admission-requirements";
import { resolveTopAdmissions } from "@/lib/top-universities";
import { TopUniversityFacts, TopUniversitySources } from "@/components/TopUniversityFacts";
import { universityPhotos } from "@/data/university-photos";
import { findVerifiedProgram, verifiedPrograms } from "@/data/verified-programs";
import { programForDate, matchProgram, matchStatusLabels } from "@/lib/match-programs";
import { getAdmissionDate } from "@/lib/admission-date";
import { formatProgramDegree } from "@/lib/profile-options";
import { createProfileSearchParams, parseApplicantProfile } from "@/lib/profile-query";
import { loadApplicantProfile } from "@/lib/supabase/applicant-profile";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { PageHead } from "@/components/page/PageHead";

import {
  AfterAdmission,
  Block,
  CheckedNearby,
  CheckedProgrammes,
  DocumentDays,
  formatDate,
  KeyFacts,
  permitStep,
  Rules,
  SourceLinks,
} from "./parts";
import styles from "./UniversityPage.module.css";
import { getLocale, getT, prepareServerLocale } from "@/i18n/server";
import { documentsByDay } from "@/lib/document-due";
import { flagSrc } from "@/lib/flags";
import { displayCountryName } from "@/lib/country-name";

type RawSearchParams = Record<
  string,
  string | string[] | undefined
>;

type UniversityPageProps = {
  params: Promise<{
    id: string;
  }>;

  searchParams: Promise<RawSearchParams>;
};

function findUniversity(id: string) {
  return catalog.universities.find(
    (university) => university.id === id,
  );
}

function toUrlSearchParams(query: RawSearchParams) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        params.append(key, item);
      }
    } else if (value !== undefined) {
      params.set(key, value);
    }
  }

  return params;
}

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({
  params,
  searchParams,
}: UniversityPageProps): Promise<Metadata> {
  const { id } = await params;
  const query = await searchParams;
  const university = findUniversity(id);

  const t = await getT();

  if (!university) {
    return {
      title: t("University not found"),
    };
  }

  // Query strings can carry a personal profile (citizenship, languages,
  // residence status). Only the plain university page is indexable.
  const personalised = Object.keys(query).length > 0;
  // Catalog names come from an imported list and can be inaccurate
  // ("University of Zilinska"); verified program data has the official name.
  const name =
    verifiedPrograms.find((program) => program.universityId === university.id)
      ?.universityName ??
    findPendingProgramGroups({ universityId: university.id })[0]
      ?.universityName ??
    university.name;

  // The deadline is what people search for; it is only promised where the
  // rules of this intake were read.
  const verified = verifiedPrograms.some((program) => program.universityId === university.id);

  return {
    title: t(verified ? `${name}: application deadline and documents for 2027/28` : `${name}: admission and documents`),
    description: t(
      verified
        ? `Application deadline, documents, entrance exam and fee at ${name}, read on the faculty's own pages.`
        : `Where to read the admission rules, fees and dates of ${name}, with links to the official pages.`,
    ),
    alternates: {
      canonical: `/universities/${encodeURIComponent(university.id)}`,
    },
    ...(personalised
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}

export default async function UniversityPage({
  params,
  searchParams,
}: UniversityPageProps) {
  await prepareServerLocale();
  const { id } = await params;
  const query = await searchParams;
  const queryParams = toUrlSearchParams(query);
  const university = findUniversity(id);
  const flow = firstValue(query.flow) === "route" ? "route" : "explore";

  if (!university) {
    notFound();
  }

  const topEntry = topUniversities.find(
    (entry) => entry.catalogId === university.id,
  );
  // Top 100 reference facts: the same text and sources as the card on
  // /explore/top. They are not a verified route and never produce a match.
  const topAdmissions = topEntry ? resolveTopAdmissions(topEntry) : null;
  const topCs = topEntry ? topComputerScience[topEntry.rank] : undefined;
  // University-wide admission requirements (reference only), shown in the
  // "Admission requirements" panel when there is no verified route.
  const topRequirements = topEntry ? topAdmissionRequirements[topEntry.rank] : undefined;
  const topRequirementsCheckedAt = topRequirements
    ? topRequirements.sources.reduce(
        (latest, source) => (source.checkedAt > latest ? source.checkedAt : latest),
        "",
      )
    : null;

  const selectedProgram = firstValue(query.program)?.trim() || null;
  const requestedProgram = findVerifiedProgram(
    firstValue(query.programId) ?? null,
  );
  const verifiedProgram =
    requestedProgram?.universityId === university.id
      ? requestedProgram
      : null;
  let profile = flow === "route" ? parseApplicantProfile(queryParams) : null;

  if (!profile && flow === "route" && isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      profile = await loadApplicantProfile(supabase, user.id);
    }
  }

  // The round in force today (a later verified round after the main
  // deadline), so the dates shown match the route built from them.
  const today = getAdmissionDate();
  const roundProgram = verifiedProgram ? programForDate(verifiedProgram, today) : null;
  const match = verifiedProgram && profile ? matchProgram(profile, verifiedProgram, today) : null;

  const resultsParams = profile ? createProfileSearchParams(profile) : new URLSearchParams(queryParams);
  resultsParams.set("flow", flow);
  resultsParams.delete("programId");

  const resultsHref = resultsParams.get("program")
    ? `/${flow}/universities?${resultsParams.toString()}`
    : "/explore";
  const previewParams = new URLSearchParams(resultsParams);
  if (verifiedProgram) previewParams.set("programId", verifiedProgram.id);
  const previewHref = `/route/preview?${previewParams.toString()}`;
  const buildRouteHref = `/route/profile?${new URLSearchParams({
    country: university.countryCode,
    program:
      verifiedProgram?.category ?? selectedProgram ?? "",
    ...(verifiedProgram ? { degree: verifiedProgram.degreeLevel, intake: verifiedProgram.intake } : {}),
  }).toString()}`;
  const editProfileHref = `/route/profile?${resultsParams.toString()}`;

  // A match can exist with canBuildRoute: false (passed deadline, incompatible
  // profile, unsupported policy). Every Preview entry point uses this one rule;
  // otherwise people with a profile are sent back to edit it without losing data.
  const canOpenPreview = Boolean(verifiedProgram && match?.canBuildRoute);
  const baseRouteAction = canOpenPreview
    ? { href: previewHref, heroLabel: "Preview my route" }
    : profile
      ? { href: editProfileHref, heroLabel: "Edit my profile" }
      : { href: buildRouteHref, heroLabel: "Build my route" };

  const universityPrograms = verifiedPrograms.filter(
    (program) => program.universityId === university.id,
  );
  // Announced programs without approved rules for the intake. They are shown
  // as "coming soon" only; they never produce a match or a route.
  // When the selected field is verified here, coming-soon listings of other
  // fields (e.g. UPJŠ medicine on the UPJŠ law page) would mislabel the
  // field card and offer a full path for the wrong field, so they stay off.
  const selectedFieldVerified = Boolean(
    selectedProgram &&
      universityPrograms.some((program) => program.category === selectedProgram),
  );
  const pendingGroups = verifiedProgram || selectedFieldVerified
    ? []
    : findPendingProgramGroups({ universityId: university.id });
  // Nothing was chosen and there are checked programmes: choosing one of them
  // is the next step, not a route to a field nobody asked about.
  const chooseFirst = !verifiedProgram && !selectedProgram && universityPrograms.length > 0;
  // A university with only coming-soon listings gets the full study path
  // (admission from the reference rules plus the residence step).
  const pathGroup = canOpenPreview || chooseFirst
    ? undefined
    : pendingGroups.find((group) => !selectedProgram || group.category === selectedProgram) ??
      pendingGroups[0];
  const routeAction = pathGroup
    ? {
        href: fullPathHref(pathGroup.id, answersFromProfile(profile, pathGroup.countryCode)),
        heroLabel: "Build my full path",
      }
    : baseRouteAction;
  const displayName =
    verifiedProgram?.universityName ??
    universityPrograms[0]?.universityName ??
    pendingGroups[0]?.universityName ??
    university.name;
  const displayRegion =
    verifiedProgram?.city ??
    universityPrograms[0]?.city ??
    pendingGroups[0]?.city ??
    university.region ??
    null;

  // When this page is opened for a field without verified rules (e.g.
  // Medicine) but the university has a verified route in another field,
  // point to that route instead of leaving only "Verification pending".
  const availableRoute = verifiedProgram || chooseFirst
    ? null
    : universityPrograms.find(
        (program) => program.category === selectedProgram,
      ) ?? universityPrograms[0] ?? null;
  const selectedFieldUnverified = Boolean(
    availableRoute &&
      selectedProgram &&
      availableRoute.category !== selectedProgram,
  );
  const availableRouteHref = availableRoute
    ? `/route/profile?${new URLSearchParams({
        country: availableRoute.countryCode,
        program: availableRoute.category,
        degree: availableRoute.degreeLevel,
        intake: availableRoute.intake,
      }).toString()}`
    : null;
  // The page of a university without a chosen programme lists all of its
  // checked programmes; each link keeps the answers the visitor came with.
  const otherProgrammes = verifiedProgram ? [] : universityPrograms;
  const programmeLink = (program: (typeof universityPrograms)[number]) => {
    const linkParams = new URLSearchParams(queryParams);
    linkParams.set("programId", program.id);
    return `/universities/${encodeURIComponent(university.id)}?${linkParams.toString()}`;
  };

  // Nothing about this university is read yet: the way on is the same country.
  const nothingRead =
    !verifiedProgram && universityPrograms.length === 0 && pendingGroups.length === 0 && !topAdmissions;
  const nearby = nothingRead
    ? verifiedPrograms.filter((program) => program.countryCode === university.countryCode)
    : [];
  const permit = permitStep(university.countryCode);

  // The page is long (requirements, deadlines, sources), so the main route
  // action stays on screen in a bar at the bottom.
  const stickyAction =
    verifiedProgram || pathGroup
      ? {
          href: routeAction.href,
          label: routeAction.heroLabel,
          note: pathGroup
            ? "From application to residence, step by step"
            : "Your personal route for this programme",
        }
      : availableRoute && availableRouteHref
        ? {
            href: availableRouteHref,
            label: `Build my ${availableRoute.category} route`,
            note: "A verified route is available here",
          }
        : null;

  // Facts about the whole university. With a chosen programme its own rules
  // and dates come first, because they can differ.
  const topFacts =
    topEntry && topAdmissions ? (
    <section id="top-100" className={styles.part} aria-labelledby="top-title">
      <div>
        <h2 id="top-title">Rank {topEntry.rank} of 100 in Europe</h2>
        <p className={styles.about}>
          {topEntry.leiden.topTenPublications.toLocaleString("en-US")}{" "}
          papers among the 10% most cited ({topRankingSource.title},{" "}
          {topRankingSource.period}). Bachelor&apos;s admission facts for a
          non-EU applicant, each from an official page. Reference only: not
          a verified route.
        </p>
      </div>
      <div className={styles.topBody}>
        <TopUniversityFacts
          admissions={topAdmissions}
          computerScience={topCs}
          fields={topFieldRequirements[topEntry.rank]}
        />
        <TopUniversitySources sources={topAdmissions.sources} />
        <Link href={`/explore/top#rank-${topEntry.rank}`} className={styles.topLink}>
          See all top 100 universities
        </Link>
      </div>
    </section>
    ) : null;

  return (
    <main className={stickyAction ? styles.withStickyAction : undefined}>
      <Header />

      <PageHead
        country={university.countryCode}
        view={
          <div className={styles.photo}>
            <UniversityImage
              name={displayName}
              country={university.country}
              countryCode={university.countryCode}
              lit={universityPrograms.length > 0}
              photo={universityPhotos[university.id]}
            />
          </div>
        }
      >
        <nav>
          <Link href={resultsHref}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to universities
          </Link>
        </nav>
        <div className={styles.location}>
          <Image src={flagSrc(university.countryCode)} alt="" width={32} height={24} unoptimized />
          <span>
            <span>{displayCountryName(university.country)}</span>
            {displayRegion ? <>, <span>{displayRegion}</span></> : null}
          </span>
        </div>
        <h1>{displayName}</h1>

        {verifiedProgram && roundProgram ? (
          <>
            <div className={styles.programme}>
              <strong>{verifiedProgram.programName}</strong>
              {verifiedProgram.localProgramName !== verifiedProgram.programName ? (
                <span>{verifiedProgram.localProgramName}</span>
              ) : null}
              <span>{verifiedProgram.faculty}</span>
              <span>
                {`${verifiedProgram.programType === "long-cycle" ? "Long-cycle master's" : "Bachelor"}, ${verifiedProgram.durationYears} years, full-time`}
              </span>
            </div>
            <KeyFacts program={roundProgram} closed={roundProgram.application.deadline < today} />
          </>
        ) : (
          <p>
            {chooseFirst ? (
              <>Programs with checked rules: {universityPrograms.length}.</>
            ) : availableRoute ? (
              <>
                {selectedFieldUnverified ? (
                  <>
                    <span>Requirements for {selectedProgram} here are not verified yet.</span>{" "}
                  </>
                ) : null}
                <span>
                  Verified route: {availableRoute.category}, {formatProgramDegree(availableRoute)}, {availableRoute.intake}, {availableRoute.faculty}.
                </span>
              </>
            ) : pathGroup ? (
              <>
                {pathGroup.status === "rules-published" ? (
                  <span>
                    The {pathGroup.category} rules for {pathGroup.intake} are out. We have read them, but a personal route is not built yet.
                  </span>
                ) : (
                  <span>
                    The {pathGroup.category} rules for {pathGroup.intake} are not approved yet.
                  </span>
                )}{" "}
                <span>You can already build the full path, from the application to the residence permit.</span>
              </>
            ) : topAdmissions ? (
              "Below: the last day to apply, what the university asks for and what it costs, each from an official page."
            ) : (
              "We have not read the admission rules of this university yet. Its own website is the place to start."
            )}
          </p>
        )}

        <div className={styles.heroActions}>
          {chooseFirst && (
            <a href="#programmes" className="primary-button">
              Choose a program
            </a>
          )}

          {(verifiedProgram || pathGroup) && (
            <Link href={routeAction.href} className="primary-button">
              {routeAction.heroLabel}
            </Link>
          )}

          {availableRoute && availableRouteHref && (
            <Link href={availableRouteHref} className={pathGroup ? "secondary-button" : "primary-button"}>
              Build my {availableRoute.category} route
            </Link>
          )}

          {verifiedProgram && (
            <a
              href={verifiedProgram.application.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="secondary-button"
            >
              Official application
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          )}

          <a
            href={university.website}
            target="_blank"
            rel="noopener noreferrer"
            className={
              verifiedProgram || availableRoute || pathGroup || chooseFirst
                ? styles.quiet
                : "primary-button"
            }
          >
            University website
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>

          {topEntry && (
            <Link
              href={`/explore/top#rank-${topEntry.rank}`}
              className={styles.quiet}
            >
              #{topEntry.rank} in Europe&apos;s top 100
            </Link>
          )}
        </div>
      </PageHead>

      {nothingRead && nearby.length === 0 && !permit ? null : (
        <div className={styles.page}>
          <div className={styles.main}>
            {otherProgrammes.length > 0 && (
              <section id="programmes" className={styles.part} aria-labelledby="programmes-title">
                <div>
                  <h2 id="programmes-title">Programmes with checked rules</h2>
                  <p className={styles.about}>Open one: you will see its conditions, its documents and their days.</p>
                </div>
                <CheckedProgrammes programs={otherProgrammes} field={selectedProgram} today={today} href={programmeLink} />
              </section>
            )}

            {verifiedProgram ? null : topFacts}

            {verifiedProgram && roundProgram ? (
              <section id="admission-requirements" className={styles.part} aria-labelledby="requirements-title">
                <div>
                  <h2 id="requirements-title">Admission requirements</h2>
                  <p className={styles.checked}>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>Official rules checked {formatDate(verifiedProgram.verifiedAt)}</span>
                  </p>
                  {match ? null : (
                    <p className={styles.about}>
                      These dates and general requirements were checked against
                      university sources. Build your route to see which documents
                      and conditions apply to your background.
                    </p>
                  )}
                </div>

                {match ? (
                  <Block title={matchStatusLabels[match.status]} text={match.summary}>
                    <ul className={styles.next} aria-label="Your next actions">
                      {match.nextActions
                        .filter((action) => action !== match.summary)
                        .map((action) => (
                          <li key={action}>{action}</li>
                        ))}
                    </ul>
                  </Block>
                ) : null}

                <Block
                  title="Published entry conditions"
                  text={match ? null : "These are general program rules, not yet compared with your personal profile."}
                >
                  <Rules
                    items={verifiedProgram.minimumRequirements.map((rule) => ({ ...rule, text: rule.description }))}
                    sources={verifiedProgram.sources}
                  />
                </Block>

                {match ? (
                  <Block title="How your profile compares">
                    <Rules
                      items={match.checks.map((check) => ({ ...check, title: check.label, text: check.detail }))}
                      sources={verifiedProgram.sources}
                    />
                  </Block>
                ) : null}

                {match ? (
                  <Block
                    title="Documents that apply to you"
                    text={
                      match.canBuildRoute
                        ? "This list changes with your education status, country, and entrance route."
                        : "No personalised document checklist is generated for an incompatible or closed route."
                    }
                  >
                    {match.requiredDocuments.length > 0 ? (
                      <DocumentDays
                        groups={documentsByDay(roundProgram, match.requiredDocuments, { entrance: false })}
                        sources={verifiedProgram.sources}
                      />
                    ) : null}
                  </Block>
                ) : (
                  <Block
                    title="What to hand in and by what day"
                    text="Some documents only apply to foreign education, an entrance exam, or a waiver claim. Your route filters this list."
                  >
                    <DocumentDays
                      groups={documentsByDay(roundProgram, roundProgram.documents, { entrance: true })}
                      sources={verifiedProgram.sources}
                    />
                  </Block>
                )}

                {/* A single page already stands under every table. */}
                {verifiedProgram.sources.length > 1 ? (
                  <Block title="Where this information comes from">
                    <SourceLinks sources={verifiedProgram.sources} numbered />
                  </Block>
                ) : null}
              </section>
            ) : pendingGroups.length > 0 || topRequirements ? (
              <section id="admission-requirements" className={styles.part} aria-labelledby="requirements-title">
                <div>
                  <h2 id="requirements-title">
                    {pendingGroups.length > 0 && otherProgrammes.length > 0 ? "Programs coming soon" : "Admission requirements"}
                  </h2>
                  {pendingGroups.length > 0 ? (
                    <p className={styles.about}>
                      These rules are for orientation: your profile is not checked against them yet.
                    </p>
                  ) : null}
                </div>

                {pendingGroups.length > 0 ? (
                  <PendingPrograms
                    groups={pendingGroups}
                    referenceOpen
                    pathAnswers={(group) => answersFromProfile(profile, group.countryCode)}
                  />
                ) : null}

                {topRequirements ? (
                  <Block
                    title={
                      pendingGroups.length > 0
                        ? "University-wide application steps (reference)"
                        : "What the university asks of international applicants"
                    }
                    text={
                      <>
                        Read on the university&apos;s own pages for non-EU
                        bachelor&apos;s applicants with a school certificate from
                        abroad (checked {formatDate(topRequirementsCheckedAt!)}).
                        With a school certificate from an EU/EEA country, a
                        different procedure may apply. This is reference
                        information, not a verified route: DocRoute does not check
                        your profile against it. Confirm details on the programme
                        page before you apply.
                      </>
                    }
                  >
                    <RequirementOverview
                      applicationDocuments={topRequirements.applicationDocuments}
                      entranceRequirements={topRequirements.entranceRequirements}
                      afterAdmission={topRequirements.afterAdmission}
                    />
                    <SourceLinks sources={topRequirements.sources} />
                  </Block>
                ) : null}
              </section>
            ) : null}

            {verifiedProgram ? topFacts : null}

            {nearby.length > 0 && (
              <section className={styles.part} aria-labelledby="nearby-title">
                <div>
                  <h2 id="nearby-title">Where the rules are already checked</h2>
                  <p className={styles.about}>
                    Universities in the same country. We have read the conditions and the days of their programs.
                  </p>
                </div>
                <CheckedNearby programs={nearby} today={today} />
              </section>
            )}

            {nothingRead ? null : (
              <p className={styles.notice}>
                Sources and verification dates are shown beside every published
                requirement. Final admission decisions always belong to the
                university.
              </p>
            )}
          </div>

          {permit ? <AfterAdmission step={permit} locale={await getLocale()} /> : null}
        </div>
      )}

      {stickyAction && (
        <div className={styles.stickyAction}>
          <p>
            <strong>{displayName}</strong>
            <span>{stickyAction.note}</span>
          </p>
          <Link href={stickyAction.href} className={styles.primaryAction}>
            {stickyAction.label}
          </Link>
        </div>
      )}
    </main>
  );
}
