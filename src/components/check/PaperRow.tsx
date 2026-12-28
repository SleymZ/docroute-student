import { useId, type ReactNode } from "react";
import { Check, ExternalLink, TriangleAlert } from "lucide-react";

import { DateInput } from "@/components/DateInput";
import { filingSources } from "@/data/filing-papers";
import { useLocale } from "@/i18n/client";
import { recordCountry, stampFor, type FilingQuery, type PaperProblem, type PaperResult, type PaperState } from "@/lib/paper-check";
import { addDays } from "@/lib/residence/deadlines";
import { daysText, fullDay } from "@/lib/timetable-format";

import styles from "./Check.module.css";
import { paperAnchor } from "./PaperHouse";

/** One paper: what it has to be, and once somebody has it, whether the one
 *  they have will do on the day they apply. */
export function PaperRow({
  result,
  query,
  today,
  onChange,
}: {
  result: PaperResult;
  query: FilingQuery;
  today: string;
  onChange: (patch: Partial<PaperState>) => void;
}) {
  const id = useId();
  const { paper, state, problems, ready } = result;
  const stamp = stampFor(paper, query, today);
  const country = recordCountry(paper);
  const slovak = query.to === "SK";
  const passport = paper.id === "passport";
  const source = filingSources[paper.source];

  return (
    <li id={paperAnchor(paper.id)} className={styles.paper} data-ready={ready || undefined}>
      <h4>
        <label>
          <input
            type="checkbox"
            checked={Boolean(state.have) && !state.skip}
            disabled={state.skip}
            onChange={(event) => onChange({ have: event.target.checked })}
          />
          <span>
            <span>{paper.title}</span>
            {country ? (
              <>
                : <span>{country}</span>
              </>
            ) : null}
          </span>
        </label>
      </h4>
      <div className={styles.about}>
        <p>
          <a href={source.url} target="_blank" rel="noreferrer" title={source.publisher} className={styles.official}>
            <span lang={slovak ? "sk" : "cs"} translate="no">
              {paper.official}
            </span>
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </p>
        <p>
          <span>{paper.text}</span>
          {paper.note ? (
            <>
              {" "}
              <span>{paper.note}</span>
            </>
          ) : null}
        </p>

        {state.skip ? null : state.have ? (
          <div className={styles.fields}>
            {passport ? (
              <>
                {slovak ? null : (
                  <Field label="Issued on" id={`${id}-issued`}>
                    <DateInput id={`${id}-issued`} value={state.issued ?? ""} max={query.on} onCommit={(issued) => onChange({ issued: issued || undefined })} />
                  </Field>
                )}
                <Field label="Valid until" id={`${id}-until`}>
                  <DateInput id={`${id}-until`} value={state.until ?? ""} onCommit={(until) => onChange({ until: until || undefined })} />
                </Field>
              </>
            ) : paper.maxAgeDays !== null ? (
              <Field label="Issued on" id={`${id}-issued`}>
                <DateInput id={`${id}-issued`} value={state.issued ?? ""} max={query.on} onCommit={(issued) => onChange({ issued: issued || undefined })} />
              </Field>
            ) : null}
            {/* A record that names its own last day (Czech Ministry of Foreign Affairs). */}
            {paper.country && !slovak ? (
              <Field label="Valid until, if it says so" id={`${id}-until`}>
                <DateInput id={`${id}-until`} value={state.until ?? ""} onCommit={(until) => onChange({ until: until || undefined })} />
              </Field>
            ) : null}
            {stamp ? (
              <Field label={stamp.kind === "legalisation" ? "Legalisation" : stamp.kind === "either" ? "Apostille or legalisation" : "Apostille"} id={`${id}-stamp`}>
                <select
                  id={`${id}-stamp`}
                  value={state.stamp ?? ""}
                  onChange={(event) => onChange({ stamp: (event.target.value || undefined) as PaperState["stamp"] })}
                >
                  <option value="">Not yet</option>
                  <option value="yes">It is on the paper</option>
                  <option value="free">The embassy does not need it</option>
                </select>
              </Field>
            ) : null}
            {paper.translate ? (
              <Field label="Translation" id={`${id}-translated`}>
                <select
                  id={`${id}-translated`}
                  value={state.translated ?? ""}
                  onChange={(event) => onChange({ translated: (event.target.value || undefined) as PaperState["translated"] })}
                >
                  <option value="">Not yet</option>
                  <option value="yes">It is done</option>
                  <option value="free">{slovak ? "It is in Slovak or Czech" : "It is in Czech"}</option>
                </select>
              </Field>
            ) : null}
          </div>
        ) : (
          <ul className={styles.needs}>
            {paper.maxAgeDays !== null ? <li>Issued on <Day iso={addDays(query.on, -paper.maxAgeDays)} /> or later</li> : null}
            {stamp ? (
              <li>
                {stamp.kind === "legalisation" ? "With legalisation" : stamp.kind === "either" ? "With an apostille or legalisation" : "With an apostille"}
              </li>
            ) : null}
            {paper.translate ? <li>{slovak ? "In Slovak or Czech, or with a translation" : "In Czech, or with a translation"}</li> : null}
          </ul>
        )}

        {paper.optional ? (
          <label className={styles.skip}>
            <input type="checkbox" checked={Boolean(state.skip)} onChange={(event) => onChange({ skip: event.target.checked || undefined })} />
            <span>{paper.optional}</span>
          </label>
        ) : null}

        <div aria-live="polite">
          {state.skip ? null : state.have && ready ? (
            <p className={styles.good}>
              <Check size={19} strokeWidth={2.6} aria-hidden="true" />
              {result.stayUntil ? (
                <span>Ready. It covers a stay until <Day iso={result.stayUntil} />.</span>
              ) : result.until && !passport ? (
                <span>Ready. You can hand it in until <Day iso={result.until} />.</span>
              ) : (
                <span>Ready.</span>
              )}
            </p>
          ) : state.have ? (
            problems.map((problem) => (
              <p key={problem.kind} className={problem.kind === "no-date" || problem.kind === "passport-dates" ? styles.ask : styles.bad}>
                {problem.kind === "no-date" || problem.kind === "passport-dates" ? null : <TriangleAlert size={19} aria-hidden="true" />}
                <span>
                  <Problem problem={problem} slovak={slovak} legalisation={stamp?.kind === "legalisation"} />
                </span>
              </p>
            ))
          ) : null}
        </div>
      </div>
    </li>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

/** A day inside a sentence. An element of its own, so that the sentence is
 *  translated as a whole around it. */
function Day({ iso }: { iso: string }) {
  const locale = useLocale();
  return (
    <b translate="no" className={styles.date}>
      {fullDay(iso, locale)}
    </b>
  );
}

function Problem({ problem, slovak, legalisation }: { problem: PaperProblem; slovak: boolean; legalisation: boolean }) {
  const locale = useLocale();
  switch (problem.kind) {
    case "too-old":
      return (
        <>
          On the day you apply it will be <b translate="no">{daysText(problem.days, locale)}</b> old, and the limit is{" "}
          <b translate="no">{daysText(problem.limit, locale)}</b>. Order a new one on <Day iso={problem.from} /> or later.
        </>
      );
    case "expired":
      return <>It is valid only until <Day iso={problem.until} />. You need a new one.</>;
    case "future":
      return <>This day is after the day you apply. Check the date.</>;
    case "no-date":
      return <>Enter the day it was issued.</>;
    case "passport-dates":
      return slovak ? <>Enter the last day it is valid.</> : <>Enter both days from your passport.</>;
    case "passport-old":
      return <>It will be more than 10 years old on the day you apply. You need a new passport.</>;
    case "passport-ends":
      return slovak ? (
        <>It ends before the day you apply. You need a new passport.</>
      ) : (
        <>It ends too soon: it must be valid for 3 more months after you leave. You need a new passport.</>
      );
    case "stamp":
      return legalisation ? <>The legalisation is still missing.</> : <>The apostille is still missing.</>;
    case "translation":
      return <>The translation is still missing.</>;
    case "missing":
      return null;
  }
}
