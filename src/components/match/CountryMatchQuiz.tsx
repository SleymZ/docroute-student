"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";

import { CountryPicker, type CountryOption } from "@/components/CountryPicker";
import { applicantCountryOptions, citizenshipCountryOptions } from "@/data/applicant-countries";
import {
  encodeMatchAnswers,
  lifestyleKeys,
  MAX_LANGUAGES,
  matchLanguages,
  parseMatchAnswers,
  type BusinessKind,
  type EducationLevel,
  type LanguageLevel,
  type Lifestyle,
  type MatchAnswers,
  type MatchField,
  type MatchPurpose,
  type SponsorStatus,
} from "@/lib/country-match-answers";
import { HouseWindow } from "@/components/house/HouseWindow";
import house from "@/components/house/House.module.css";
import { StageWindow } from "@/components/house/StageWindow";
import { PageHead } from "@/components/page/PageHead";
import page from "@/components/page/Page.module.css";
import { countryPages } from "@/lib/country-list";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { saveMoveProfile } from "@/lib/supabase/move-profile";

import {
  businessChoices,
  educationChoices,
  fieldChoices,
  levelChoices,
  lifestyleQuestions,
  purposeChoices,
  purposeThings,
  sponsorChoices,
} from "./labels";
import styles from "./CountryMatch.module.css";

type StepId = "purpose" | "you" | "languages" | "details" | "lifestyle";

const steps: ReadonlyArray<{ id: StepId; label: string }> = [
  { id: "purpose", label: "Purpose" },
  { id: "you", label: "About you" },
  { id: "languages", label: "Languages" },
  { id: "details", label: "Your plan" },
  { id: "lifestyle", label: "How you live" },
];

const euOptions: readonly CountryOption[] = countryPages.filter((country) => country.code !== "CH");

type LanguageRow = { key: number; code: string; level: LanguageLevel };

type Draft = {
  purpose: MatchPurpose | "";
  citizenship: string;
  livesIn: string;
  residentWhereLives: boolean;
  education: EducationLevel | "";
  languages: LanguageRow[];
  studyField: MatchField | "";
  studyEnglish: "yes" | "no" | "";
  hasOffer: "yes" | "no" | "";
  offerCountry: string;
  familyWhere: "eu" | "outside" | "";
  sponsorCountry: string;
  sponsorStatus: SponsorStatus | "";
  businessKind: BusinessKind | "";
  lifestyle: Partial<Lifestyle>;
};

export type MatchPrefill = {
  citizenship?: string;
  education?: EducationLevel;
  languages?: Array<{ code: string; level: LanguageLevel }>;
};

function initialDraft(initial: MatchAnswers | null, prefill: MatchPrefill | null): Draft {
  const languages = (initial?.languages ?? prefill?.languages ?? []).map((language, index) => ({ key: index + 1, ...language }));
  return {
    purpose: initial?.purpose ?? "",
    citizenship: initial?.citizenship ?? prefill?.citizenship ?? "",
    livesIn: initial?.livesIn ?? "",
    residentWhereLives: initial?.residentWhereLives ?? false,
    education: initial?.education ?? prefill?.education ?? "",
    languages: languages.length ? languages : [{ key: 1, code: "", level: "fluent" }],
    studyField: initial?.study?.field ?? "",
    studyEnglish: initial?.study ? (initial.study.english ? "yes" : "no") : "",
    hasOffer: initial?.work ? (initial.work.offerCountry ? "yes" : "no") : "",
    offerCountry: initial?.work?.offerCountry ?? "",
    familyWhere: initial?.family ? (initial.family.sponsorCountry ? "eu" : "outside") : "",
    sponsorCountry: initial?.family?.sponsorCountry ?? "",
    sponsorStatus: initial?.family?.sponsorStatus ?? "",
    businessKind: initial?.business?.kind ?? "",
    lifestyle: initial?.lifestyle ?? {},
  };
}

/** The questions of a step that still have no answer, from top to bottom. */
function unanswered(step: StepId, draft: Draft): string[] {
  const need: Array<[id: string, answered: boolean]> = [];
  switch (step) {
    case "purpose":
      need.push(["purpose", Boolean(draft.purpose)]);
      break;
    case "you":
      need.push(["citizenship", Boolean(draft.citizenship)], ["education", Boolean(draft.education)]);
      break;
    case "languages":
      break;
    case "details":
      if (draft.purpose === "study") {
        need.push(["field", Boolean(draft.studyField)], ["english", Boolean(draft.studyEnglish)]);
      } else if (draft.purpose === "work") {
        need.push(["offer", Boolean(draft.hasOffer)]);
        if (draft.hasOffer === "yes") need.push(["offer-country", Boolean(draft.offerCountry)]);
      } else if (draft.purpose === "family") {
        need.push(["family-where", Boolean(draft.familyWhere)]);
        if (draft.familyWhere === "eu") need.push(["sponsor-country", Boolean(draft.sponsorCountry)]);
        need.push(["sponsor", Boolean(draft.sponsorStatus)]);
      } else if (draft.purpose === "business") {
        need.push(["business", Boolean(draft.businessKind)]);
      }
      break;
    case "lifestyle":
      for (const key of lifestyleKeys) need.push([key, Boolean(draft.lifestyle[key])]);
      break;
  }
  return need.filter(([, answered]) => !answered).map(([id]) => id);
}

function toAnswers(draft: Draft): MatchAnswers | null {
  return parseMatchAnswers({
    purpose: draft.purpose,
    citizenship: draft.citizenship,
    livesIn: draft.livesIn || null,
    residentWhereLives: draft.residentWhereLives,
    education: draft.education,
    languages: draft.languages.filter((language) => language.code).map(({ code, level }) => ({ code, level })),
    study: { field: draft.studyField, english: draft.studyEnglish === "yes" },
    work: { offerCountry: draft.hasOffer === "yes" ? draft.offerCountry : null },
    family: { sponsorCountry: draft.familyWhere === "eu" ? draft.sponsorCountry : null, sponsorStatus: draft.sponsorStatus },
    business: { kind: draft.businessKind },
    lifestyle: draft.lifestyle,
  });
}

/** One question: the words on the left, the answers on the right. */
function Question({
  id,
  title,
  hint,
  missing,
  group = true,
  children,
}: {
  id: string;
  title: ReactNode;
  hint?: string;
  missing: readonly string[];
  /** The answers are one group of radio buttons. */
  group?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const open = missing.includes(id);
  return (
    <div className={styles.question} id={`match-${id}`} data-missing={open || undefined}>
      <div>
        <h3 id={titleId}>{title}</h3>
        {hint && <p>{hint}</p>}
        {open && <p className={styles.missing}>Not answered yet</p>}
      </div>
      <div role={group ? "radiogroup" : undefined} aria-labelledby={group ? titleId : undefined}>
        {children}
      </div>
    </div>
  );
}

function Options<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T | "";
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className={styles.options}>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}

/**
 * The country match. The first question is four windows on the wall; the
 * other four steps are windows too, and each one lights up when it is
 * answered.
 */
export function CountryMatchQuiz({
  userId,
  initial,
  prefill,
  initialPurpose,
  unavailable = false,
  back,
}: {
  /** null for a guest: the answers go to /match in the address and nothing
   *  is saved until they create an account (owner decision 2026-12-06). */
  userId: string | null;
  initial: MatchAnswers | null;
  prefill: MatchPrefill | null;
  /** The purpose already chosen on the home page: it replaces a saved one
   *  and the quiz opens at step 2. */
  initialPurpose?: MatchPurpose | null;
  unavailable?: boolean;
  /** The way back to where the person came from. */
  back?: ReactNode;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => {
    const start = initialDraft(initial, prefill);
    return initialPurpose ? { ...start, purpose: initialPurpose } : start;
  });
  const [stepIndex, setStepIndex] = useState(() => (initialPurpose ? 1 : 0));
  const [missing, setMissing] = useState<readonly string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const step = steps[stepIndex].id;
  const last = stepIndex === steps.length - 1;

  useEffect(() => {
    if (!moved.current) return;
    const heading = headingRef.current;
    if (!heading) return;
    const top = heading.getBoundingClientRect().top + window.scrollY - 120;
    if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    heading.focus({ preventScroll: true });
  }, [stepIndex]);

  function update(patch: Partial<Draft>) {
    const nextDraft = { ...draft, ...patch };
    setDraft(nextDraft);
    // A question that has just been answered stops asking.
    if (missing.length) {
      const left = unanswered(step, nextDraft);
      setMissing((current) => current.filter((id) => left.includes(id)));
    }
    setError(null);
  }

  function updateLanguage(key: number, patch: Partial<LanguageRow>) {
    update({ languages: draft.languages.map((language) => (language.key === key ? { ...language, ...patch } : language)) });
  }

  function addLanguage() {
    const key = Math.max(0, ...draft.languages.map((language) => language.key)) + 1;
    update({ languages: [...draft.languages, { key, code: "", level: "good" }] });
  }

  function go(index: number) {
    moved.current = true;
    setError(null);
    setMissing([]);
    setStepIndex(index);
  }

  async function next() {
    const left = unanswered(step, draft);
    if (left.length) {
      setMissing(left);
      setError("Answer the questions above to continue.");
      const row = document.getElementById(`match-${left[0]}`);
      row?.scrollIntoView({ block: "center", behavior: "smooth" });
      row?.querySelector<HTMLElement>("input, button, select")?.focus({ preventScroll: true });
      return;
    }
    if (!last) {
      go(stepIndex + 1);
      return;
    }
    const answers = toAnswers(draft);
    if (!answers) {
      setError("Some answers are missing. Go back and check each step.");
      return;
    }
    if (!userId) {
      setSaving(true);
      router.push(`/match?a=${encodeMatchAnswers(answers)}`);
      return;
    }
    setSaving(true);
    try {
      if (!isSupabaseConfigured()) throw new Error("Supabase is not configured");
      await saveMoveProfile(createSupabaseBrowserClient(), userId, answers);
    } catch {
      setSaving(false);
      setError("We could not save your answers. Please try again in a moment.");
      return;
    }
    router.push("/account/match");
    router.refresh();
  }

  const usedLanguages = new Set(draft.languages.map((language) => language.code).filter(Boolean));
  const livesElsewhere = Boolean(draft.livesIn) && draft.livesIn !== draft.citizenship;
  const trouble = unavailable && (
    <p className={styles.warning} role="status">
      Your saved answers could not be loaded right now. You can still answer again; saving may also fail until the
      service is back.
    </p>
  );

  if (step === "purpose") {
    return (
      <>
        <PageHead
          country="PL"
          below={
            <ul className={styles.start} aria-label="What is your move for?">
              {purposeChoices.map((item) => (
                <li key={item.value}>
                  <button
                    type="button"
                    aria-pressed={draft.purpose === item.value}
                    onClick={() => {
                      setDraft((current) => ({ ...current, purpose: item.value }));
                      go(1);
                    }}
                  >
                    <HouseWindow set="step" name={purposeThings[item.value]} sizes="(max-width: 700px) 112px, 270px" />
                    <span>
                      <strong className={house.plate}>{item.label}</strong>
                      <span>{item.text}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          }
        >
          {back}
          <h1>Where in the EU should you move?</h1>
          <p>What is your move for? Press your window. Four short steps later you will see your three countries.</p>
        </PageHead>
        <div className={`page-container ${page.page}`}>
          {trouble}
          <section aria-labelledby="match-three">
            <h2 id="match-three" className={styles.heading}>
              How the three countries are chosen
            </h2>
            <dl className={styles.facts}>
              <div>
                <dt>Easiest to move to</dt>
                <dd>From your passport, your plan and the routes DocRoute checked on official websites.</dd>
              </div>
              <div>
                <dt>Fits how you want to live</dt>
                <dd>Your answers compared with official Eurostat figures for every EU country.</dd>
              </div>
              <div>
                <dt>Best all-round</dt>
                <dd>A third country that balances both.</dd>
              </div>
            </dl>
            <p className={styles.note}>
              <span>Each country says whether DocRoute has a checked route there or official links only.</span>{" "}
              {!userId && <span>No account needed. Your answers are not stored unless you choose to save them.</span>}
            </p>
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHead
        country="PL"
        view={
          <ol className={styles.steps} aria-label="Steps">
            {steps.map((item, index) => {
              const state = index === stepIndex ? "current" : index < stepIndex ? "done" : "next";
              const picture =
                index === 0 && draft.purpose ? (
                  <HouseWindow set="step" name={purposeThings[draft.purpose]} sizes="110px" />
                ) : (
                  <StageWindow index={index} done={index < stepIndex} />
                );
              return (
                <li key={item.id} aria-current={state === "current" ? "step" : undefined}>
                  {state === "done" ? (
                    <button type="button" onClick={() => go(index)}>
                      {picture}
                      <span>{item.label}</span>
                    </button>
                  ) : (
                    <div>
                      {picture}
                      <span className={state === "current" ? house.plate : undefined}>{item.label}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        }
      >
        {back}
        <h1>Where in the EU should you move?</h1>
        {!userId && <p>No account needed. Your answers are not stored unless you choose to save them.</p>}
      </PageHead>

      <form
        className={`page-container ${page.page} ${styles.form}`}
        onSubmit={(event) => {
          event.preventDefault();
          void next();
        }}
        noValidate
      >
        {trouble}

        {step === "you" && (
          <>
            <div className={styles.title}>
              <h2 ref={headingRef} tabIndex={-1}>
                About you
              </h2>
              <p>Your passport decides most of the rules. We never ask for documents.</p>
            </div>
            <Question id="citizenship" title="Citizenship" missing={missing} group={false}>
              <CountryPicker
                quiet
                label="Citizenship"
                value={draft.citizenship}
                options={citizenshipCountryOptions}
                placeholder="Choose your citizenship"
                onChange={(code) => update({ citizenship: code })}
              />
            </Question>
            <Question id="lives" title="Where do you live now?" missing={missing} group={false}>
              <CountryPicker
                quiet
                label="Where do you live now?"
                value={draft.livesIn}
                options={applicantCountryOptions}
                placeholder="Choose a country"
                onChange={(code) => update({ livesIn: code })}
              />
              {livesElsewhere && (
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={draft.residentWhereLives}
                    onChange={(event) => update({ residentWhereLives: event.target.checked })}
                  />
                  <span>I have a residence permit or a long-stay visa there</span>
                </label>
              )}
            </Question>
            <Question
              id="education"
              title="Your highest finished education"
              hint={
                draft.purpose === "study"
                  ? "For study we look for your next degree: a bachelor's after secondary school, a master's after a bachelor's."
                  : undefined
              }
              missing={missing}
            >
              <Options
                name="education"
                value={draft.education}
                options={educationChoices}
                onChange={(value) => update({ education: value })}
              />
            </Question>
          </>
        )}

        {step === "languages" && (
          <>
            <div className={styles.title}>
              <h2 ref={headingRef} tabIndex={-1}>
                Languages you speak
              </h2>
              <p>
                Include your native language. Speaking a country&apos;s language makes the move and daily life easier.
              </p>
            </div>
            {draft.languages.map((language, index) => (
              <div key={language.key} className={styles.question}>
                <div>
                  <label className={styles.field}>
                    <span className="sr-only">Language {index + 1}</span>
                    <select
                      value={language.code}
                      onChange={(event) => updateLanguage(language.key, { code: event.target.value })}
                    >
                      <option value="">Choose language</option>
                      {matchLanguages
                        .filter((option) => option.code === language.code || !usedLanguages.has(option.code))
                        .map((option) => (
                          <option key={option.code} value={option.code}>
                            {option.name}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
                <div role="radiogroup" aria-label="Level" className={styles.level}>
                  <Options
                    name={`level-${language.key}`}
                    value={language.level}
                    options={levelChoices}
                    onChange={(value) => updateLanguage(language.key, { level: value })}
                  />
                  <button
                    type="button"
                    className={styles.remove}
                    onClick={() => update({ languages: draft.languages.filter((item) => item.key !== language.key) })}
                    aria-label="Remove language"
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
            {draft.languages.length < MAX_LANGUAGES && (
              <button type="button" className={styles.add} onClick={addLanguage}>
                <Plus size={18} aria-hidden="true" />
                Add a language
              </button>
            )}
          </>
        )}

        {step === "details" && (
          <>
            <div className={styles.title}>
              <h2 ref={headingRef} tabIndex={-1}>
                Your plan
              </h2>
              {draft.purpose === "study" && <p>We check where DocRoute has verified programmes for you.</p>}
              {draft.purpose === "work" && <p>A job offer usually decides the country.</p>}
              {draft.purpose === "family" && (
                <p>Family reunification happens in the country where your family member lives.</p>
              )}
              {draft.purpose === "business" && <p>The kind of business decides which permit you need.</p>}
            </div>
            {draft.purpose === "study" && (
              <>
                <Question id="field" title="What do you want to study?" missing={missing}>
                  <Options
                    name="field"
                    value={draft.studyField}
                    options={fieldChoices}
                    onChange={(value) => update({ studyField: value })}
                  />
                </Question>
                <Question id="english" title="Do you want to study in English?" missing={missing}>
                  <Options
                    name="english"
                    value={draft.studyEnglish}
                    options={[
                      { value: "yes", label: "Yes, in English" },
                      { value: "no", label: "The local language is fine" },
                    ]}
                    onChange={(value) => update({ studyEnglish: value })}
                  />
                </Question>
              </>
            )}
            {draft.purpose === "work" && (
              <>
                <Question id="offer" title="Do you already have a job offer in an EU country?" missing={missing}>
                  <Options
                    name="offer"
                    value={draft.hasOffer}
                    options={[
                      { value: "no", label: "Not yet" },
                      { value: "yes", label: "Yes" },
                    ]}
                    onChange={(value) => update({ hasOffer: value })}
                  />
                </Question>
                {draft.hasOffer === "yes" && (
                  <Question id="offer-country" title="Country of the job offer" missing={missing} group={false}>
                    <CountryPicker
                      quiet
                      label="Country of the job offer"
                      value={draft.offerCountry}
                      options={euOptions}
                      placeholder="Choose a country"
                      onChange={(code) => update({ offerCountry: code })}
                    />
                  </Question>
                )}
              </>
            )}
            {draft.purpose === "family" && (
              <>
                <Question id="family-where" title="Where does your family member live?" missing={missing}>
                  <Options
                    name="family-where"
                    value={draft.familyWhere}
                    options={[
                      { value: "eu", label: "In an EU country" },
                      { value: "outside", label: "Outside the EU" },
                    ]}
                    onChange={(value) => update({ familyWhere: value })}
                  />
                </Question>
                {draft.familyWhere === "eu" && (
                  <Question id="sponsor-country" title="Their country" missing={missing} group={false}>
                    <CountryPicker
                      quiet
                      label="Their country"
                      value={draft.sponsorCountry}
                      options={euOptions}
                      placeholder="Choose a country"
                      onChange={(code) => update({ sponsorCountry: code })}
                    />
                  </Question>
                )}
                <Question id="sponsor" title="Your family member is" missing={missing}>
                  <Options
                    name="sponsor"
                    value={draft.sponsorStatus}
                    options={sponsorChoices}
                    onChange={(value) => update({ sponsorStatus: value })}
                  />
                </Question>
              </>
            )}
            {draft.purpose === "business" && (
              <Question id="business" title="What do you plan?" missing={missing}>
                <Options
                  name="business"
                  value={draft.businessKind}
                  options={businessChoices}
                  onChange={(value) => update({ businessKind: value })}
                />
              </Question>
            )}
          </>
        )}

        {step === "lifestyle" && (
          <>
            <div className={styles.title}>
              <h2 ref={headingRef} tabIndex={-1}>
                How do you want to live?
              </h2>
              <p>
                There are no right answers. We compare them with official EU statistics, never with opinions about
                people.
              </p>
            </div>
            {lifestyleQuestions.map((question) => (
              <Question key={question.key} id={question.key} title={question.legend} missing={missing}>
                <Options
                  name={`lifestyle-${question.key}`}
                  value={draft.lifestyle[question.key] ?? ""}
                  options={question.options}
                  onChange={(value) =>
                    update({ lifestyle: { ...draft.lifestyle, [question.key]: value } as Partial<Lifestyle> })
                  }
                />
              </Question>
            ))}
          </>
        )}

        <div className={styles.actions}>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="primary-button" disabled={saving}>
            {last ? (saving ? (userId ? "Saving…" : "Loading…") : "Show my 3 countries") : "Next"}
          </button>
          <button type="button" className="secondary-button" onClick={() => go(stepIndex - 1)}>
            Back
          </button>
          <span className={styles.count}>
            Step {stepIndex + 1} of {steps.length}
          </span>
        </div>
      </form>
    </>
  );
}
