import Link from "next/link";

import { ExternalLink } from "lucide-react";

import {
  formatPendingDegree,
  isCurrentReference,
  pendingStatusLabel,
  type PendingProgramGroup,
} from "@/data/pending-programs";
import { fullPathHref, type FullPathAnswers } from "@/lib/full-path";
import { formatPlanDate } from "@/lib/residence/deadlines";
import type { OfficialSource } from "@/types/admission";

import styles from "./PendingPrograms.module.css";
import { RequirementOverview } from "./RequirementOverview";

type PendingProgramsProps = {
  groups: readonly PendingProgramGroup[];
  // Results pages link each group to its university page; the university
  // page itself shows the faculty, because its name is the heading there.
  universityHref?: (group: PendingProgramGroup) => string;
  // Open the "last year's rules" block by default (the university page);
  // results pages keep it collapsed so the list stays short.
  referenceOpen?: boolean;
  // Citizenship and status from the person's profile (for this country),
  // so "Build my full path" opens the path directly.
  pathAnswers?: (group: PendingProgramGroup) => FullPathAnswers | null;
};

export function PendingPrograms({
  groups,
  universityHref,
  referenceOpen = false,
  pathAnswers,
}: PendingProgramsProps) {
  if (groups.length === 0) {
    return null;
  }

  return (
    <section className={styles.section}>
      {/* The page of a university says this in its own words. */}
      {universityHref ? (
        <div className={styles.intro}>
          <h2>Coming soon</h2>
          <p>
            Listed so you can plan ahead. Your profile is not matched against
            them until the approved rules for this intake are published and
            checked. Where available, the faculty&apos;s approved rules (last
            year&apos;s, or this intake&apos;s if already published) are
            summarised for reference only. &ldquo;Build my full path&rdquo;
            turns them into a step-by-step plan, including the student visa or
            residence step.
          </p>
        </div>
      ) : null}

      {groups.map((group) => (
        <article key={group.id} className={styles.group}>
          <header>
            <h3>
              {universityHref ? (
                <Link href={universityHref(group)}>{group.universityName}</Link>
              ) : (
                group.faculty
              )}
            </h3>
            <p className={styles.scope}>
              {universityHref ? (
                <>
                  <span>{group.faculty}</span>, <span>{group.city}</span>
                  <br />
                </>
              ) : null}
              <span>{formatPendingDegree(group.degreeLevel, group.category)}</span>, <span>{group.category}</span>, {group.intake}
            </p>
            <p className={styles.status}>
              <strong>{pendingStatusLabel(group.status)}</strong>{" "}
              <span>checked {formatPlanDate(group.checkedAt)}</span>
            </p>
          </header>

          <ul className={styles.programs}>
            {group.programs.map((program) => (
              <li key={program.localProgramName}>
                <strong>{program.programName}</strong>
                {program.localProgramName !== program.programName ? <span>{program.localProgramName}</span> : null}
              </li>
            ))}
          </ul>

          <p className={styles.note}>{group.statusNote}</p>

          {group.referenceRules && (
            <details
              className={styles.previous}
              open={referenceOpen || undefined}
            >
              <summary>
                {isCurrentReference(group)
                  ? `Published rules (${group.referenceRules.intake}), for reference`
                  : `Last year's rules (${group.referenceRules.intake}), for orientation`}
              </summary>
              <div>
                <p className={styles.warning} role="note">
                  {isCurrentReference(group) ? (
                    <>
                      A short summary of the faculty&apos;s published rules for{" "}
                      {group.intake}. DocRoute has not built a personalised route
                      from them yet, so read the official document before you
                      apply.{" "}
                    </>
                  ) : (
                    <>
                      These are <strong>not</strong> the rules for {group.intake}.
                      They often change little from year to year, but dates,
                      thresholds and fees can change. Check the {group.intake}{" "}
                      rules before you apply; DocRoute will replace this block
                      once they are approved and checked.{" "}
                    </>
                  )}
                  {group.referenceRules.approvedNote}
                </p>
                <RequirementOverview {...group.referenceRules.overview} />
                <dl className={styles.facts}>
                  {group.referenceRules.facts.map((fact) => (
                    <div key={fact.label}>
                      <dt>{fact.label}</dt>
                      <dd>{fact.value}</dd>
                    </div>
                  ))}
                  {group.referenceRules.programRules.map((item) => {
                    const program = group.programs.find(
                      (entry) => entry.localProgramName === item.localProgramName,
                    );
                    return (
                      <div key={item.localProgramName}>
                        <dt>{program?.programName ?? item.localProgramName}</dt>
                        <dd>{item.rule}</dd>
                      </div>
                    );
                  })}
                </dl>
                <Sources sources={group.referenceRules.sources} />
              </div>
            </details>
          )}

          <Sources sources={group.sources} />

          <p className={styles.actions}>
            <Link href={fullPathHref(group.id, pathAnswers?.(group))} className="secondary-button">
              Build my full path
            </Link>
            {universityHref && (
              <Link href={universityHref(group)}>View university</Link>
            )}
          </p>
        </article>
      ))}
    </section>
  );
}

function Sources({ sources }: { sources: readonly Pick<OfficialSource, "id" | "url" | "title" | "checkedAt">[] }) {
  return (
    <ul className={styles.sources}>
      {sources.map((source) => (
        <li key={source.id}>
          <a href={source.url} target="_blank" rel="noopener noreferrer">
            {source.title}
            <ExternalLink size={13} aria-hidden="true" />
          </a>{" "}
          <span>checked {formatPlanDate(source.checkedAt)}</span>
        </li>
      ))}
    </ul>
  );
}
