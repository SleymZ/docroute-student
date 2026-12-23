import { citizenshipStage } from "@/data/citizenship-notes";
import type { MovePurpose } from "@/data/move-purposes";
import { slovakiaResidenceRules } from "@/data/slovakia-residence";
import { slovakiaResidentSources } from "@/data/slovakia-residents";
import { findCountryPage } from "@/lib/country-list";
import { findCountryGuide } from "@/lib/residence/country-guides";
import { buildCzechiaRoute } from "@/lib/residence/czechia";
import { buildSlovakiaResidenceStage } from "@/lib/residence/slovakia";
import { buildSlovakiaBusinessRoute, buildSlovakiaFamilyRoute } from "@/lib/residence/slovakia-family-business";
import { buildSlovakiaWorkRoute } from "@/lib/residence/slovakia-work";
import { studyResidenceFor } from "@/lib/residence/study-routes";
import type { ApplicantProfile } from "@/types/admission";
import type { RouteSource, RouteStage } from "@/types/route-preview";

// Every step behind a timetable, from the same builders as the detailed
// routes, for the assumption the timetable makes: a first permit, applied
// for from abroad. Work: with a job offer. Family: a spouse joining a
// non-EU relative with a residence permit. Business: a sole trader.

const ABROAD = "non-eu-passport-no-residence" as const;

export type PlanSteps = { stages: RouteStage[]; sources: RouteSource[] };

function core(from: string, to: string, purpose: MovePurpose): PlanSteps | null {
  const base = { citizenshipCountryCode: from, currentResidenceStatus: ABROAD };
  if (to === "SK") {
    if (purpose === "study") {
      const profile: ApplicantProfile = {
        ...base,
        destinationCountryCode: "SK",
        studyCategory: "Computer Science",
        degreeLevel: "bachelor",
        intake: "2027/28",
        educationCountryCode: from,
        educationStatus: "final-year",
        gradeScale: "other",
        languages: [],
        waiverEvidence: [],
      };
      return {
        stages: [buildSlovakiaResidenceStage(profile)],
        sources: [...slovakiaResidenceRules.sources, ...slovakiaResidentSources] as RouteSource[],
      };
    }
    const country = { ...base, destinationCountryCode: "SK" as const };
    if (purpose === "work") {
      return buildSlovakiaWorkRoute({
        ...country,
        jobOffer: "yes",
        slovakGraduate: "no",
        blueCardConditions: "unsure",
        shortageOccupation: "unsure",
      });
    }
    return purpose === "family"
      ? buildSlovakiaFamilyRoute({ ...country, sponsor: "temporary-residence", relation: "spouse", bothAdults: "yes" })
      : buildSlovakiaBusinessRoute({ ...country, form: "trade-licence" });
  }
  if (to === "CZ" && (purpose === "study" || purpose === "work")) {
    return buildCzechiaRoute({
      ...base,
      destinationCountryCode: "CZ",
      purpose,
      ...(purpose === "work"
        ? { jobOffer: "yes" as const, czechGraduate: "no" as const, blueCardConditions: "unsure" as const }
        : {}),
    });
  }
  if (purpose === "study") return studyResidenceFor(to, from);
  const guide = findCountryGuide(to, purpose);
  if (!guide || guide.coverage === "official-link") return null;
  return { stages: guide.variants[0].stages, sources: guide.sources };
}

/** The checked steps for a passport ("ZZ": any non-EU passport), or null
 *  where the site only knows the official page. */
export function planSteps(from: string, to: string, purpose: MovePurpose, today: string): PlanSteps | null {
  const steps = core(from, to, purpose);
  if (!steps) return null;
  const name = findCountryPage(to)?.name ?? to;
  const passport = citizenshipStage(from, to, to === "NL" ? "the Netherlands" : name, purpose, { asOf: today });
  const stages = [...(passport ? [passport.stage] : []), ...steps.stages];
  const sources = [...new Map([...steps.sources, ...(passport?.sources ?? [])].map((source) => [source.id, source])).values()];
  const used = new Set(stages.flatMap((stage) => stage.tasks.flatMap((task) => task.sourceIds)));
  return { stages, sources: sources.filter((source) => used.has(source.id)) };
}

/** The same steps in the visitor's language. The list that can be ticked off
 *  runs in the browser, which does not carry these texts itself. */
export function translatedSteps({ stages, sources }: PlanSteps, t: (text: string) => string): PlanSteps {
  return {
    stages: stages.map((stage) => ({
      ...stage,
      title: t(stage.title),
      description: t(stage.description),
      timing: t(stage.timing),
      tasks: stage.tasks.map((task) => ({
        ...task,
        title: t(task.title),
        description: t(task.description),
        ...(task.dueLabel ? { dueLabel: t(task.dueLabel) } : {}),
      })),
    })),
    sources: sources.map((source) => ({ ...source, title: t(source.title), publisher: t(source.publisher) })),
  };
}

/** A country and purpose with checked steps (and so a page of its own). */
export function hasPlanPage(to: string, purpose: MovePurpose): boolean {
  return core("ZZ", to, purpose) !== null;
}
