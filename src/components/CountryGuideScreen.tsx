"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Check, ExternalLink, Info } from "lucide-react";

import { SourceNote } from "@/components/SourceNote";
import { CountryPicker } from "@/components/CountryPicker";
import { FeedbackForm } from "@/components/FeedbackForm";
import { citizenshipCountryOptions } from "@/data/applicant-countries";
import { citizenshipStage } from "@/data/citizenship-notes";
import { isEuEeaSwissCitizen } from "@/lib/profile-options";
import { linkedCountryName, linkedGuideCountries } from "@/lib/residence/linked-guides";
import { ConfirmRoute } from "@/components/ConfirmRoute";
import { LockedStep, PlusMoreSteps } from "@/components/Plus";
import { useAccess } from "@/hooks/useAccess";
import { lockedStepCount, stepAccess } from "@/lib/access";
import { PrintNote, SaveRoutePdf } from "@/components/SaveRoutePdf";
import { useRouteProgress } from "@/hooks/useRouteProgress";
import { findCountryGuide, pickVariant } from "@/lib/residence/country-guides";
import type { RouteSource, RouteTaskStatus } from "@/types/route-preview";

import page from "@/components/page/Page.module.css";
import { StageMark } from "@/components/house/StageMark";
import { StageWindow } from "@/components/house/StageWindow";
import { PageHead } from "@/components/page/PageHead";
import { flagSrc } from "@/lib/flags";

import styles from "./WorkRouteScreen.module.css";
import { PassportWarning } from "@/components/PassportWarning";
import { PassportBadge } from "@/components/PassportBadge";

const PURPOSE_NAMES = { work: "Work", family: "Family", business: "Business" };
const PURPOSE_THINGS = { work: "vacancy", family: "civil", business: "setup" } as const;

function isActionableTask(status: RouteTaskStatus) {
  return status === "action" || status === "attention";
}

export function CountryGuideScreen({ asOfDate }: { asOfDate: string }) {
  const access = useAccess();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const guide = findCountryGuide(searchParams.get("country"), searchParams.get("purpose"));
  const variant = guide ? pickVariant(guide, searchParams.get("variant")) : null;
  const routeKey = guide && variant ? `guide-${guide.country.toLowerCase()}-${guide.purpose}:${guide.version}:${variant.id}` : null;
  const routeProgress = useRouteProgress(routeKey);

  const breadcrumb = (
    <nav aria-label="Breadcrumb" data-print-hide="">
      <Link href={`/?for=${guide?.purpose ?? "work"}`}>
        <ArrowLeft size={15} aria-hidden="true" />
        Home
      </Link>
      <span aria-hidden="true">/</span>
      {guide ? (
        <>
          <span>{guide.countryName}</span>
          <span aria-hidden="true">/</span>
          <span>{PURPOSE_NAMES[guide.purpose]}</span>
        </>
      ) : (
        <span>Residence guide</span>
      )}
    </nav>
  );

  if (!guide || !variant) {
    return <GuideChooser purpose={searchParams.get("purpose")} />;
  }

  const citizenship = (searchParams.get("citizenship") ?? "").toUpperCase();
  const passport = citizenshipStage(
    citizenship,
    guide.country,
    guide.countryName,
    guide.purpose,
    { asOf: asOfDate },
  );
  const stages = passport ? [passport.stage, ...variant.stages] : variant.stages;
  const euCitizen = citizenship && isEuEeaSwissCitizen(citizenship) && citizenship !== guide.country;

  function chooseCitizenship(code: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (code) params.set("citizenship", code);
    else params.delete("citizenship");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const completed = new Set(routeProgress.values);
  const actionable = stages.flatMap((stage) => stage.tasks.filter((task) => isActionableTask(task.status)));
  const completedCount = actionable.filter((task) => completed.has(task.id)).length;
  const progress = actionable.length ? Math.round((completedCount / actionable.length) * 100) : 100;
  const usedSourceIds = new Set(stages.flatMap((stage) => stage.tasks.flatMap((task) => task.sourceIds)));
  const allSources: RouteSource[] = [...guide.sources, ...(passport ? passport.sources : [])];
  const sources = allSources.filter(
    (source, index) => usedSourceIds.has(source.id) && allSources.findIndex((item) => item.id === source.id) === index,
  );

  function chooseVariant(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("variant", id);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <>
      <PageHead country={guide.country} thing={PURPOSE_THINGS[guide.purpose]}>
        {breadcrumb}
        <h1>{guide.title}</h1>
        <p className={styles.summary}>
          <strong>{guide.intro}</strong> {variant.summary}
        </p>
        <div className={styles.headActions}>
          <SaveRoutePdf title={guide.title} stages={stages} completed={completed} asOfDate={asOfDate} />
        </div>
      </PageHead>
      <div className={styles.page}>
        <PrintNote asOfDate={asOfDate} />
        <PassportBadge citizenship={citizenship} verified={guide.coverage !== "official-link"} />
        <ConfirmRoute title={guide.title} purpose={guide.purpose} countryCode={guide.country} routeKey={routeKey} stepIds={actionable.map((task) => task.id)} />

        {guide.variants.length > 1 && (
          <fieldset className={styles.choice} data-print-hide="">
            <legend>Which situation is yours?</legend>
            <div className={styles.choiceOptions}>
              {guide.variants.map((option) => (
                <label key={option.id} data-checked={option.id === variant.id || undefined}>
                  <input
                    type="radio"
                    name="guide-variant"
                    value={option.id}
                    checked={option.id === variant.id}
                    onChange={() => chooseVariant(option.id)}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className={styles.choice} data-print-hide="">
          <CountryPicker
            label="Your citizenship (adds what applies to your passport)"
            value={citizenship}
            options={citizenshipCountryOptions}
            placeholder="Select citizenship"
            onChange={chooseCitizenship}
          />
          <PassportWarning citizenship={citizenship} destination={guide.country} />
        </div>

        <ol className={styles.strip} aria-label="Route stages">
          {stages.map((stage, index) => {
            const tasks = stage.tasks.filter((task) => isActionableTask(task.status));
            const done = tasks.filter((task) => completed.has(task.id)).length;
            const complete = tasks.length > 0 && done === tasks.length;
            return (
              <li key={stage.id} data-complete={complete || undefined}>
                <a href={`#stage-${stage.id}`}>
                  <StageWindow index={index} done={complete} />
                  <strong>{stage.stripLabel ?? stage.eyebrow}</strong>
                  <span className={styles.when}>{stage.timing}</span>
                  {tasks.length > 0 && (
                    <small>
                      {done} of {tasks.length} done
                    </small>
                  )}
                </a>
              </li>
            );
          })}
        </ol>

        <div className={styles.layout}>
          <div className={styles.main}>
            <div className={styles.notice} role="note">
              <AlertTriangle size={17} aria-hidden="true" />
              <ul>
                <li>Not covered yet: {guide.notCovered}</li>
                <li>
                  {guide.coverage === "official-link"
                    ? "Each step points to the official page; DocRoute has not verified this country's procedure step by step yet."
                    : "This is a checklist from official guidance, without a dated plan."}
                </li>
                {euCitizen && (
                  <li>
                    You chose an EU, EEA or Swiss citizenship: this checklist is for citizens of other countries. EU
                    citizens use their free-movement rights instead (registration where the country requires it).
                  </li>
                )}
              </ul>
            </div>

            {stages.map((stage, index) => (
              <section key={stage.id} id={`stage-${stage.id}`} className={styles.stage} aria-labelledby={`stage-${stage.id}-title`}>
                <header className={styles.stageHead}>
                  <StageMark index={index} tasks={stage.tasks} completed={completed} />
                  <div>
                    <h2 id={`stage-${stage.id}-title`}>{stage.title}</h2>
                    <p>{stage.description}</p>
                  </div>
                </header>
                <ul className={styles.tasks}>
                  {stepAccess(stage.tasks, access.tier).map(({ task, locked }, order) => {
                    if (locked) return <LockedStep key={task.id} order={order} className={styles.task} />;
                    const canTick = isActionableTask(task.status);
                    const done = completed.has(task.id);
                    return (
                      <li key={task.id} className={styles.task} data-status={task.status} data-done={done || undefined}>
                        {canTick ? (
                          <button
                            type="button"
                            className={styles.tick}
                            aria-pressed={done}
                            aria-label={done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
                            onClick={() => routeProgress.toggle(task.id)}
                          >
                            {done && <Check size={14} aria-hidden="true" />}
                          </button>
                        ) : (
                          <span className={styles.infoMark} aria-hidden="true">
                            <Info size={14} />
                          </span>
                        )}
                        <div className={styles.taskBody}>
                          <div className={styles.taskTitle}>
                            <h3>{task.title}</h3>
                            {task.status === "attention" && <span className={styles.flag}>Needs attention</span>}
                          </div>
                          <p>{task.description}</p>
                          <div className={styles.taskMeta}>
                            {sources
                              .filter((source) => task.sourceIds.includes(source.id))
                              .map((source) => (
                                <a key={source.id} href={source.url} target="_blank" rel="noopener noreferrer">
                                  {source.title}
                                </a>
                              ))}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <PlusMoreSteps hidden={lockedStepCount(stage.tasks, access.tier)} />
              </section>
            ))}

            <section className={styles.sourceList} aria-labelledby="guide-sources">
              <h2 id="guide-sources">Sources</h2>
              <ul>
                {sources.map((source) => (
                  <li key={source.id}>
                    <a href={source.url} target="_blank" rel="noopener noreferrer">
                      {source.title}
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                    <SourceNote source={source} />
                  </li>
                ))}
              </ul>
              <p className={styles.disclaimer}>{guide.disclaimer}</p>
            </section>
            <FeedbackForm />
          </div>

          <aside className={styles.side} aria-label="Key figures and progress">
            <ol className={styles.keyDates}>
              {variant.keyFacts.map((fact) => (
                <li key={fact.label}>
                  <span>{fact.label}</span>
                  <strong>{fact.value}</strong>
                </li>
              ))}
            </ol>
            <div className={styles.progress}>
              <div className={styles.progressLine}>
                <span>
                  {completedCount} of {actionable.length} steps done
                </span>
                <strong>{progress}%</strong>
              </div>
              <div className={styles.bar} aria-hidden="true">
                <span style={{ width: `${progress}%` }} />
              </div>
              <p className={styles.sync} data-error={routeProgress.error ? "true" : undefined}>
                {routeProgress.loading
                  ? "Loading your progress…"
                  : routeProgress.error
                    ? "Sync is unavailable. Progress is still saved on this device."
                    : routeProgress.signedIn
                      ? "Progress syncs with your account."
                      : "Progress is saved on this device."}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

// /route/guide without a valid country: every country with a work, family
// or business guide, verified ones first.
function GuideChooser({ purpose }: { purpose: string | null }) {
  const chosen = purpose === "business" ? "business" : purpose === "work" ? "work" : "family";
  const verified: Record<string, string> =
    chosen === "work"
      ? { SK: "/route/work", CZ: "/route/czechia?country=CZ&purpose=work", AT: "/route/guide?country=AT&purpose=work" }
      : {
          SK: `/route/${chosen}?country=SK`,
          CZ: `/route/guide?country=CZ&purpose=${chosen}`,
          AT: `/route/guide?country=AT&purpose=${chosen}`,
        };
  const countries = (list: Array<{ code: string; name: string; href: string }>) => (
    <ul className={styles.guideList}>
      {list.map(({ code, name, href }) => (
        <li key={code}>
          <Link href={href}>
            <Image src={flagSrc(code)} alt="" width={24} height={18} unoptimized />
            <span>{name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <PageHead thing={PURPOSE_THINGS[chosen]}>
        <h1>
          {chosen === "family" ? "Joining family in Europe" : chosen === "work" ? "Working in Europe" : "Doing business in Europe"}
        </h1>
        <p>
          Slovakia, Czechia and Austria have checklists verified by DocRoute. For the other EU countries and
          Switzerland, the checklist links each step to the official page. Choose a country.
        </p>
      </PageHead>
      <div className={`page-container ${page.page}`}>
        <nav className={page.filters} aria-label="Purpose">
          <div>
            {(["work", "family", "business"] as const).map((item) => (
              <Link
                key={item}
                href={`/route/guide?purpose=${item}`}
                aria-current={chosen === item ? "page" : undefined}
                scroll={false}
              >
                {PURPOSE_NAMES[item]}
              </Link>
            ))}
          </div>
        </nav>
        <section className={page.section} aria-labelledby="guide-verified">
          <h2 id="guide-verified">Verified by DocRoute</h2>
          {countries([
            { code: "SK", name: "Slovakia", href: verified.SK },
            { code: "CZ", name: "Czechia", href: verified.CZ },
            { code: "AT", name: "Austria", href: verified.AT },
          ])}
        </section>
        <section className={page.section} aria-labelledby="guide-links">
          <h2 id="guide-links">Official links</h2>
          {countries(
            linkedGuideCountries.map((code) => ({
              code,
              name: linkedCountryName(code).replace(/^the /, "").replace(/^./, (letter) => letter.toUpperCase()),
              href: `/route/guide?country=${code}&purpose=${chosen}`,
            })),
          )}
        </section>
      </div>
    </>
  );
}
