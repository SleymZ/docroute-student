import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, TriangleAlert } from "lucide-react";

import { CoverageSign } from "@/components/CoverageTable";
import { HouseWindow } from "@/components/house/HouseWindow";
import { REGION_NAMES } from "@/data/region-names";
import type { Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { languageName, type MatchAnswers } from "@/lib/country-match-answers";
import { isWarning, type CountryPick, type EaseFactor, type LifestyleReason, type MatchResult, type MatchRole } from "@/lib/country-match";
import { coverageRows, type CoverageLevel } from "@/lib/coverage";
import { flagSrc } from "@/lib/flags";
import { paint, unlitAt } from "@/lib/house";
import { formatPlanDate } from "@/lib/residence/deadlines";
import type { RouteSource } from "@/types/route-preview";

import {
  businessChoices,
  educationChoices,
  fieldChoices,
  labelOf,
  levelChoices,
  lifestyleQuestions,
  purposeChoices,
  purposeThings,
  roleLabels,
  sponsorChoices,
} from "./labels";
import styles from "./CountryMatch.module.css";

const roles: Record<MatchRole, { label: string; text: string }> = {
  easiest: {
    label: roleLabels.easiest,
    text: "Your passport, your plan and the rules DocRoute checked on official websites.",
  },
  lifestyle: {
    label: roleLabels.lifestyle,
    text: "Your answers about daily life, compared with official Eurostat statistics.",
  },
  overall: {
    label: roleLabels.overall,
    text: "A good balance of an easier move and the life you described.",
  },
};

const routeLabels: Record<Exclude<MatchAnswers["purpose"], "study">, string> = {
  work: "DocRoute has a checked step-by-step work route",
  family: "DocRoute has a checked step-by-step family route",
  business: "DocRoute has a checked step-by-step business route",
};

function easeLine(factor: EaseFactor) {
  switch (factor.kind) {
    case "free-movement":
      return "Free movement: as an EU citizen you need no visa or work permit there";
    case "passport":
      return factor.title;
    case "family-exception":
      return `${factor.title}. Some family members can still apply: check the exact conditions on the route before you plan`;
    case "verified-route":
      return routeLabels[factor.purpose];
    case "verified-programmes":
      return factor.english
        ? `Checked ${factor.field} programmes taught in English: ${factor.count}`
        : `Checked ${factor.field} programmes: ${factor.count}`;
    case "study-residence":
      return "DocRoute checked the steps for the student residence permit";
    case "job-offer":
      return "You have a job offer there";
    case "blue-card":
      return "The EU Blue Card applies there (a university degree and a qualified job offer)";
    case "family-there":
      return "Your family member lives there";
    case "speaks-language":
      return `You speak ${languageName(factor.language)}, an official language there`;
    case "lives-there":
      return "You already live there with a residence permit";
  }
}

function reasonLine(reason: LifestyleReason, locale: Locale) {
  const value = new Intl.NumberFormat(locale).format(reason.value);
  switch (reason.indicator) {
    case "prices":
      return reason.value >= 99.5
        ? "Prices close to the EU average"
        : `Prices ${Math.round(100 - reason.value)}% below the EU average`;
    case "cold":
      return reason.direction === -1 ? "Mild winters" : "Real winters";
    case "heat":
      return reason.direction === 1 ? "Hot summers" : "Cool summers";
    case "cities":
      return reason.direction === 1 ? `${value}% of people live in cities` : `Only ${value}% of people live in cities`;
    case "hours":
      return `${value} hours in a usual full-time working week`;
    case "vacancies":
      return `Job vacancy rate: ${value}%`;
    case "unemployment":
      return `Unemployment: ${value}%`;
    case "lifeSatisfaction":
      return `Life satisfaction: ${value} out of 10`;
    case "crime":
      return `Only ${value}% report crime or vandalism in their area`;
    case "foreignLanguages":
      return `${value}% of adults know a foreign language`;
    case "nonEuResidents":
      return reason.direction === 1
        ? `${value}% of residents are non-EU citizens`
        : `Only ${value}% of residents are non-EU citizens`;
  }
}

function routeAction(pick: CountryPick, purpose: MatchAnswers["purpose"]) {
  if (purpose === "study") {
    return pick.route.href.startsWith("/explore/") ? "See the programmes" : "Open the country page";
  }
  return pick.route.coverage === "verified" ? "Open the route" : "Official links";
}

/** A country as a house: the window of the reason to move, lit where
 *  DocRoute has checked the steps, and under it why this country. */
function Pick({
  pick,
  purpose,
  level,
  index,
  locale,
}: {
  pick: CountryPick;
  purpose: MatchAnswers["purpose"];
  level: CoverageLevel;
  index: number;
  locale: Locale;
}) {
  const role = roles[pick.role];
  const easeFirst = pick.role !== "lifestyle";
  const ease = pick.easeFactors.map((factor) => (
    <li key={`ease-${factor.kind}`} data-tone={isWarning(factor) ? "warn" : undefined}>
      {isWarning(factor) ? <TriangleAlert size={18} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}
      <span>{easeLine(factor)}</span>
    </li>
  ));
  const life = pick.lifestyleReasons.map((reason) => (
    <li key={`life-${reason.indicator}`}>
      <Check size={18} aria-hidden="true" />
      <span>
        {reasonLine(reason, locale)}
        <small>
          <span>Place {reason.rank} of 27</span>
          {", "}
          <a href={reason.source.url} target="_blank" rel="noreferrer">
            Eurostat {reason.source.year}
          </a>
        </small>
      </span>
    </li>
  ));
  return (
    <li className={styles.pick}>
      <div className={`painted ${styles.house}`} style={paint(pick.code)}>
        <HouseWindow
          set={level === "links" ? "closed" : "step"}
          name={level === "links" ? unlitAt(index) : purposeThings[purpose]}
          sizes="(max-width: 900px) 112px, 170px"
        />
        <div>
          <Image data-flag="" src={flagSrc(pick.code)} alt="" width={40} height={30} unoptimized />
          <h2>{pick.name}</h2>
          <p>{role.label}</p>
          <CoverageSign level={level} />
        </div>
      </div>
      <div className={styles.about}>
        <p>{role.text}</p>
        {ease.length || life.length ? (
          <ul className={styles.reasons}>{easeFirst ? [...ease, ...life] : [...life, ...ease]}</ul>
        ) : (
          <p className={styles.note}>No single factor stands out: this country scores evenly on your answers.</p>
        )}
      </div>
      <div className={styles.go}>
        <Link href={pick.route.href} className={index === 0 ? "primary-button" : "secondary-button"}>
          {routeAction(pick, purpose)}
        </Link>
        {pick.route.href !== pick.countryHref && <Link href={pick.countryHref}>Country page</Link>}
      </div>
    </li>
  );
}

function formatDay(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Bratislava" }).format(date);
}

function regionName(code: string | null) {
  return code ? (REGION_NAMES[code] ?? code) : "";
}

/** Words from the lists of the quiz, each one translated on its own. */
function Words({ words }: { words: readonly string[] }) {
  return words.map((word) => (
    <span key={word} className={styles.line}>
      {word}
    </span>
  ));
}

function Place({ code }: { code: string }) {
  return (
    <>
      <Image src={flagSrc(code)} alt="" width={22} height={16} unoptimized />
      <span>{regionName(code)}</span>
    </>
  );
}

/** The answers the three countries were chosen from. */
function MoveProfileSummary({ answers }: { answers: MatchAnswers }) {
  const details: string[] = [];
  if (answers.study) {
    details.push(labelOf(fieldChoices, answers.study.field));
    details.push(answers.study.english ? "Wants to study in English" : "The local language is fine");
  }
  if (answers.work) {
    details.push(answers.work.offerCountry ? `Job offer in ${regionName(answers.work.offerCountry)}` : "No job offer yet");
  }
  if (answers.family) {
    details.push(
      answers.family.sponsorCountry
        ? `Family member in ${regionName(answers.family.sponsorCountry)}`
        : "Family member outside the EU",
    );
    details.push(labelOf(sponsorChoices, answers.family.sponsorStatus));
  }
  if (answers.business) details.push(labelOf(businessChoices, answers.business.kind));

  return (
    <dl className={styles.facts}>
      <div>
        <dt>Purpose</dt>
        <dd>
          <Words words={[labelOf(purposeChoices, answers.purpose), ...details].filter(Boolean)} />
        </dd>
      </div>
      <div>
        <dt>Citizenship</dt>
        <dd>
          <Place code={answers.citizenship} />
        </dd>
      </div>
      <div>
        <dt>Lives in</dt>
        <dd>
          {answers.livesIn ? <Place code={answers.livesIn} /> : "Not given"}
          {answers.livesIn && answers.residentWhereLives && (
            <>
              {", "}
              <span>with a residence permit</span>
            </>
          )}
        </dd>
      </div>
      <div>
        <dt>Education</dt>
        <dd>{labelOf(educationChoices, answers.education)}</dd>
      </div>
      <div>
        <dt>Languages</dt>
        <dd>
          {answers.languages.length
            ? answers.languages.map((language) => (
                <span key={language.code} className={styles.line}>
                  <span>{languageName(language.code)}</span>
                  {", "}
                  <span className={styles.lower}>{labelOf(levelChoices, language.level)}</span>
                </span>
              ))
            : "None given"}
        </dd>
      </div>
      {lifestyleQuestions.map((question) => (
        <div key={question.key}>
          <dt>{question.short}</dt>
          <dd>{labelOf(question.options, answers.lifestyle[question.key])}</dd>
        </div>
      ))}
    </dl>
  );
}

function uniqueSources(result: MatchResult) {
  const seen = new Map<string, RouteSource>();
  for (const pick of result.picks) {
    for (const reason of pick.lifestyleReasons) seen.set(reason.source.id + reason.source.year, reason.source);
  }
  for (const item of result.excluded) for (const source of item.sources) seen.set(source.id, source);
  for (const note of result.notes) for (const source of note.sources) seen.set(source.id, source);
  return [...seen.values()];
}

export async function CountryMatchResults({
  result,
  answers,
  updatedAt,
  editHref = "/account/match?edit=1",
  save,
}: {
  result: MatchResult;
  answers: MatchAnswers;
  /** When the answers were saved; null for a guest's unsaved answers. */
  updatedAt: string | null;
  editHref?: string;
  /** What a guest can do to keep the answer. */
  save?: ReactNode;
}) {
  const locale = await getLocale();
  const sources = uniqueSources(result);
  const coverage = new Map(coverageRows().map((row) => [row.code, row.levels[answers.purpose]]));
  return (
    <>
      <ul className={styles.picks}>
        {result.picks.map((pick, index) => (
          <Pick
            key={pick.code}
            pick={pick}
            purpose={answers.purpose}
            level={coverage.get(pick.code) ?? "links"}
            index={index}
            locale={locale}
          />
        ))}
      </ul>
      <p className={styles.key}>
        A lit window means that DocRoute checked the steps there. A place is counted among the 27 EU countries.
      </p>

      {(result.excluded.length > 0 || result.familyOutsideEu || result.ownCountry || result.notes.length > 0) && (
        <section className={styles.notes} aria-label="Notes">
          {result.excluded.length > 0 && (
            <div>
              <strong>Not suggested for your passport</strong>
              <ul>
                {result.excluded.map((item) => (
                  <li key={item.code}>{item.title}</li>
                ))}
              </ul>
            </div>
          )}
          {result.familyOutsideEu && (
            <p>
              Your family member does not live in an EU country, so family is not part of this comparison. Family
              reunification is applied for in the country where your family member lives.
            </p>
          )}
          {result.ownCountry && (
            <p>{regionName(result.ownCountry)} is your own country, so it is not suggested: you already have every right to live there.</p>
          )}
          {result.notes.map((note) => (
            <div key={note.title}>
              <strong>{note.title}</strong>
              <p>{note.description}</p>
            </div>
          ))}
        </section>
      )}

      {save}

      <div className={styles.basis}>
        <section>
          <h2 className={styles.heading}>What we based this on</h2>
          <MoveProfileSummary answers={answers} />
          {updatedAt && <p className={styles.note}>Saved {formatDay(updatedAt)}</p>}
          <Link href={editHref} className={`secondary-button ${styles.edit}`}>
            Edit answers
          </Link>
        </section>
        <section>
          <h2 className={styles.heading}>How we pick</h2>
          <p className={styles.method}>
            “Easiest to move to” uses your passport, your plan and the rules DocRoute checked on official websites; for
            other countries we link to the official pages. “Fits how you want to live” compares your answers with official
            Eurostat statistics, never with opinions about the people of a country. “Best all-round” balances both. This is
            a starting point, not legal advice: always check the official sources before you apply.
          </p>
          {sources.length > 0 && (
            <ul className={styles.sources} aria-label="Sources">
              {sources.map((source) => (
                <li key={source.id + source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.title}
                  </a>
                  <small>
                    {source.publisher}, checked {formatPlanDate(source.checkedAt)}
                  </small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
