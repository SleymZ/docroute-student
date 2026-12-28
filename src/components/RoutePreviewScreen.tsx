"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { ArrowLeft, ArrowUpRight, CalendarDays, Check, ExternalLink, Info } from "lucide-react";

import { findVerifiedProgram } from "@/data/verified-programs";
import { AdmissionSources } from "@/components/AdmissionSources";
import house from "@/components/house/House.module.css";
import { StageMark } from "@/components/house/StageMark";
import { StageWindow } from "@/components/house/StageWindow";
import { EmptyPage } from "@/components/page/EmptyPage";
import { MovePlanner } from "@/components/MovePlanner";
import { ConfirmRoute } from "@/components/ConfirmRoute";
import { LockedStep, PlusFeature, PlusMoreSteps } from "@/components/Plus";
import { useAccess } from "@/hooks/useAccess";
import { lockedStepCount, stepAccess } from "@/lib/access";
import { PrintNote, SaveRoutePdf } from "@/components/SaveRoutePdf";
import { FeedbackForm } from "@/components/FeedbackForm";
import { SourceNote } from "@/components/SourceNote";
import { WaitlistCta } from "@/components/WaitlistCta";
import { paint } from "@/lib/house";
import { slovakiaResidenceRules } from "@/data/slovakia-residence";
import { planCzechiaDeadlines } from "@/lib/residence/czechia";
import { useApplicantProfile } from "@/hooks/useApplicantProfile";
import { useRouteProgress } from "@/hooks/useRouteProgress";
import { buildRoutePreview, czechStudyRoute } from "@/lib/build-route-preview";
import { matchProgram, matchStatusLabels } from "@/lib/match-programs";
import { createProfileSearchParams, getProfileProgressId } from "@/lib/profile-query";
import { addDays, isIsoDate, planStudyResidenceDeadlines } from "@/lib/residence/deadlines";
import {
  isChangeOfPurpose,
  residenceFilingPlace,
  usesThirdCountryResidence,
} from "@/lib/residence/slovakia";
import type { RouteTaskStatus } from "@/types/route-preview";

import { PageHead } from "@/components/page/PageHead";

import styles from "./RoutePreviewScreen.module.css";
import steps from "./WorkRouteScreen.module.css";
import { flagSrc } from "@/lib/flags";
import { PassportWarning } from "@/components/PassportWarning";
import { PassportBadge } from "@/components/PassportBadge";
import { REGION_NAMES } from "@/data/region-names";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

/** What the box to tick does not say by itself. */
const statusNotes: Partial<Record<RouteTaskStatus, string>> = {
  ready: "Condition met",
  attention: "Needs attention",
  "not-applicable": "Not applicable",
};

// "ready" means the profile already meets the condition (e.g. recognition
// does not apply), so it is neither an open action nor something to tick.
function isActionable(status: RouteTaskStatus) {
  return status === "action" || status === "attention";
}

export function RoutePreviewScreen({ asOfDate }: { asOfDate: string }) {
  const access = useAccess();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const profileState = useApplicantProfile(searchParams);
  const profile = profileState.profile;
  const programId = searchParams.get("programId");
  const program = findVerifiedProgram(programId);
  const route = useMemo(() => {
    if (!profile || !program) {
      return null;
    }

    return buildRoutePreview(
      profile,
      matchProgram(profile, program, asOfDate),
    );
  }, [profile, program, asOfDate]);
  const routeKey =
    route && program
      ? `${program.id}:${route.version}:${getProfileProgressId(route.generatedFor)}`
      : null;
  const routeProgress = useRouteProgress(routeKey);
  const completedTasks = routeProgress.values;

  // The move date lives in the URL so it survives reloads, can be shared and
  // renders the same on the server and in the browser.
  const rawMoveDate = searchParams.get("move") ?? "";
  // Dates are part of Plus: a date in the address is ignored on the Free plan.
  const moveDate = access.plus && isIsoDate(rawMoveDate) ? rawMoveDate : "";
  const czechRoute = useMemo(
    () => (profile && program?.countryCode === "CZ" ? czechStudyRoute(profile) : null),
    [profile, program],
  );
  const thirdCountry = czechRoute
    ? czechRoute.procedure === "study"
    : profile
      ? usesThirdCountryResidence(profile)
      : false;
  const deadlinePlan = useMemo(() => {
    if (!profile || !program || !route || !thirdCountry || !moveDate) {
      return null;
    }
    // Only Slovakia and Czechia have a dated residence planner; other
    // countries' routes show their steps without computed dates.
    if (!czechRoute && program.countryCode !== "SK") {
      return null;
    }

    if (czechRoute) {
      return planCzechiaDeadlines(czechRoute, moveDate, asOfDate, program.application.admissionDate);
    }

    return planStudyResidenceDeadlines({
      moveDate,
      today: asOfDate,
      filing: residenceFilingPlace(profile.currentResidenceStatus),
      applicationDeadline: program.application.deadline,
      admissionDate: program.application.admissionDate,
      processingDays: slovakiaResidenceRules.processingTimeDays,
      changeOfPurpose: isChangeOfPurpose(profile),
    });
  }, [profile, program, route, thirdCountry, czechRoute, moveDate, asOfDate]);
  const datedTaskLabels = new Map(
    (deadlinePlan?.items ?? [])
      .filter((item) => item.taskId)
      .map((item) => [
        item.taskId as string,
        // That task bundles several duties; only the arrival report is dated.
        item.taskId === "post-card-duties"
          ? `Report arrival ${item.dateLabel.replace(/^By /, "by ")}`
          : item.dateLabel,
      ]),
  );

  function changeMoveDate(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (isIsoDate(value)) {
      params.set("move", value);
    } else {
      params.delete("move");
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  if (profileState.loading) {
    return <div className={`${steps.page} ${styles.loading}`} role="status">Loading your saved profile…</div>;
  }

  if (!profile || !program || !route) {
    return (
      <EmptyPage
        title="Choose a programme that is still open"
        text="A route needs a checked programme for your country, field, degree and intake. After its last day to apply, or for another intake, it cannot be used."
        href={profile ? `/route/universities?${createProfileSearchParams(profile).toString()}` : "/explore"}
        action={profile ? "Return to your options" : "Choose a university"}
      />
    );
  }

  const universityParams = createProfileSearchParams(profile);
  universityParams.set("flow", "route");
  universityParams.set("programId", program.id);
  const universityHref = `/universities/${encodeURIComponent(
    program.universityId,
  )}?${universityParams.toString()}`;
  // Changing the profile changes the progress namespace, so earlier ticks
  // are not carried into a route built for different data.
  const editProfileHref = `/route/profile?${createProfileSearchParams(profile).toString()}`;
  // My route stores the answers this route was built from, also when they
  // came from the saved account profile, so editing the profile later does
  // not change the confirmed route.
  const confirmParams = createProfileSearchParams(route.generatedFor);
  confirmParams.set("programId", program.id);
  if (moveDate) confirmParams.set("move", moveDate);
  const confirmPath = `${pathname}?${confirmParams.toString()}`;
  const actionableTasks = route.stages.flatMap((stage) =>
    stage.tasks.filter(
      (task) => isActionable(task.status),
    ),
  );
  const completedCount = actionableTasks.filter((task) =>
    completedTasks.has(task.id),
  ).length;

  return (
    <>
      <PageHead country={program.countryCode} thing="apply">
        <nav data-print-hide="">
          <Link href={universityHref}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to program
          </Link>
          <span>/</span>
          <strong>Preview route</strong>
        </nav>
        <h1>
          Your route to <span>{program.universityName}</span>
        </h1>
        <p>
          One personalised sequence for university documents, admission
          conditions, enrolment, and the residence stage that applies to
          your citizenship and current status.
        </p>
        <p role="status">
          <strong>{matchStatusLabels[route.match.status]}</strong>
          <br />
          <span>{route.match.summary}</span>
        </p>
        <p data-about="">
          <Image src={flagSrc(program.countryCode)} alt={`${program.country} flag`} width={36} height={26} unoptimized />
          <span>
            <strong>{program.programName}</strong>
            <span>{program.faculty}</span>
            <span>{program.intake}</span>
          </span>
        </p>
        <div className={steps.headActions}>
          <SaveRoutePdf title={`Route to ${program.universityName}`} stages={route.stages} completed={completedTasks} asOfDate={asOfDate} />
        </div>
      </PageHead>
      <div className={steps.page}>
        <PrintNote asOfDate={asOfDate} />
        <PassportBadge citizenship={profile?.citizenshipCountryCode} />
        <PassportWarning citizenship={profile?.citizenshipCountryCode} destination={program.countryCode} residenceStatus={profile?.currentResidenceStatus} />

        <dl className={styles.routeFacts}>
          <div>
            <dt>Destination</dt>
            <dd>
              <span>{program.city}</span>, <span>{program.country}</span>
            </dd>
          </div>
          <div>
            <dt>First deadline</dt>
            <dd>{formatDate(program.application.deadline)}</dd>
          </div>
          <div>
            <dt>Citizenship</dt>
            <dd>{REGION_NAMES[profile.citizenshipCountryCode] ?? profile.citizenshipCountryCode}</dd>
          </div>
          <div>
            {/* The date the faculty's rules were checked; the internal route
                version id meant nothing to applicants. */}
            <dt>Rules checked</dt>
            <dd>{formatDate(program.verifiedAt)}</dd>
          </div>
        </dl>

        <div className={styles.layout}>
          <div className={styles.timeline}>
            {access.plus ? (
              <>
            <MovePlanner
              moveDate={moveDate}
              minDate={addDays(asOfDate, 1)}
              plan={deadlinePlan}
              {...(czechRoute
                ? {
                    description:
                      "Enter the date you need to be living in Czechia, for example the start of studies. DocRoute calculates when each residence step has to be done.",
                    footnote:
                      "Dates are calculated from the published maximum periods (calendar days). The Ministry of the Interior can decide sooner.",
                  }
                : {})}
              unavailableReason={
                !czechRoute && program?.countryCode !== "SK"
                  ? "Dated residence planning is available for Slovakia and Czechia. For this country, follow the residence steps below."
                  : thirdCountry
                  ? null
                  : "Your profile does not use the third-country student residence procedure, so there are no residence deadlines to plan. See the residence stage below."
              }
              onMoveDateChange={changeMoveDate}
            />
              </>
            ) : (
              <PlusFeature feature="dates" />
            )}

            {route.stages.map((stage, index) => (
              <section className={steps.stage} key={stage.id} aria-labelledby={`stage-${stage.id}-title`}>
                <header className={steps.stageHead}>
                  <StageMark index={index} tasks={stage.tasks} completed={completedTasks} />
                  <div>
                    <h2 id={`stage-${stage.id}-title`}>{stage.title}</h2>
                    <p>{stage.description}</p>
                    <p className={`${house.plate} ${styles.stageTiming}`}>{stage.timing}</p>
                  </div>
                </header>
                <ul className={steps.tasks}>
                  {stepAccess(stage.tasks, access.tier).map(({ task, locked }, order) => {
                    if (locked) return <LockedStep key={task.id} order={order} className={steps.task} />;
                    const canComplete = isActionable(task.status);
                    const completed = completedTasks.has(task.id);
                    const due = datedTaskLabels.get(task.id) ?? task.dueLabel;
                    return (
                      <li key={task.id} className={steps.task} data-status={task.status} data-done={completed || undefined}>
                        {canComplete ? (
                          <button
                            type="button"
                            className={steps.tick}
                            aria-label={completed ? `Mark ${task.title} as incomplete` : `Mark ${task.title} as complete`}
                            aria-pressed={completed}
                            onClick={() => routeProgress.toggle(task.id)}
                          >
                            {completed && <Check size={14} aria-hidden="true" />}
                          </button>
                        ) : (
                          <span className={steps.infoMark} aria-hidden="true">
                            {task.status === "ready" ? <Check size={16} /> : <Info size={14} />}
                          </span>
                        )}
                        <div className={steps.taskBody}>
                          <div className={steps.taskTitle}>
                            <h3>{task.title}</h3>
                            {statusNotes[task.status] && (
                              <span className={steps.flag} data-status={task.status}>
                                {statusNotes[task.status]}
                              </span>
                            )}
                          </div>
                          <p>{task.description}</p>
                          <div className={steps.taskMeta}>
                            {due && (
                              <span className={steps.due}>
                                <CalendarDays size={13} aria-hidden="true" />
                                <span>{due}</span>
                              </span>
                            )}
                            <AdmissionSources sourceIds={task.sourceIds} sources={route.sources} />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <PlusMoreSteps hidden={lockedStepCount(stage.tasks, access.tier)} />
              </section>
            ))}

            <section className={steps.sourceList} aria-labelledby="route-sources">
              <h2 id="route-sources">Rules used in this route</h2>
              <ul>
                {route.sources.map((source) => (
                  <li key={source.id}>
                    <a href={source.url} target="_blank" rel="noopener noreferrer">
                      {source.title}
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                    <SourceNote source={source} />
                  </li>
                ))}
              </ul>
              <p className={steps.disclaimer}>{route.disclaimer}</p>
            </section>
            <FeedbackForm route={program.countryCode === "CZ" ? "study-cz" : "study-sk"} />
            <WaitlistCta route={program.countryCode === "CZ" ? "study-cz" : "study-sk"} />
          </div>

          <aside className={styles.controlPanel}>
            {actionableTasks.length > 0 && (
              <div className={`painted ${styles.house}`} style={paint(program.countryCode)}>
                {actionableTasks.map((task, index) => (
                  <StageWindow key={task.id} index={index} done={completedTasks.has(task.id)} />
                ))}
              </div>
            )}

            <h2>
              {completedCount} of {actionableTasks.length} steps done
            </h2>

            <p
              className={styles.memoryStatus}
              data-error={routeProgress.error ? "true" : undefined}
              role={routeProgress.error ? "status" : undefined}
            >
              {routeProgress.loading
                ? "Loading your progress…"
                : routeProgress.error
                  ? "Sync is unavailable. Progress is still saved on this device."
                  : routeProgress.syncing
                    ? "Saving progress…"
                    : routeProgress.signedIn
                      ? "Progress syncs with your DocRoute account."
                      : "Progress is saved on this device."}
            </p>

            <div className={styles.controlDeadline}>
              <span>Next fixed deadline</span>
              <strong className={house.plate}>{formatDate(program.application.deadline)}</strong>
              <span>University application</span>
            </div>

            <a
              href={program.application.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.officialApplication}
            >
              Official application
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>

            <p className={styles.panelLinks} data-print-hide="">
              <Link href={universityHref}>Review requirements</Link>
              <Link href={editProfileHref}>Edit my profile</Link>
            </p>

            <ConfirmRoute name={`${program.programName}, ${program.universityName}`} purpose="study" countryCode={program.countryCode} routePath={confirmPath} routeKey={routeKey} stepIds={actionableTasks.map((task) => task.id)} />
          </aside>
        </div>
      </div>
    </>
  );
}
