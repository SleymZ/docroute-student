import { czechiaResidenceRules, czechiaSources } from "@/data/czechia-residence";
import { slovakiaFamilyBusinessRules } from "@/data/slovakia-family-business";
import { slovakiaResidenceRules } from "@/data/slovakia-residence";
import { slovakiaWorkRules } from "@/data/slovakia-work";
import { CZ_BUSINESS_VISA_DAYS, CZ_FAMILY_EMBASSY_DAYS } from "@/lib/timetable";
import type { RouteSource } from "@/types/route-preview";

// How long the authority may take to decide, for the chart on the home
// page. The same checked rules as the timetable; nothing is typed in twice.

export type DecisionTime = { id: string; label: string; days: number };

export type DecisionCountry = {
  code: "SK" | "CZ";
  name: string;
  times: DecisionTime[];
  source: RouteSource;
};

export const decisionTimes: readonly DecisionCountry[] = [
  {
    code: "SK",
    name: "Slovakia",
    times: [
      { id: "sk-blue-card", label: "Work, EU Blue Card", days: slovakiaWorkRules.processingDays.blueCard },
      { id: "sk-work", label: "Work, single permit", days: slovakiaWorkRules.processingDays.singlePermit },
      { id: "sk-study", label: "Study", days: slovakiaResidenceRules.processingTimeDays },
      { id: "sk-family", label: "Family", days: slovakiaFamilyBusinessRules.processingDays },
      { id: "sk-business", label: "Business", days: slovakiaFamilyBusinessRules.processingDays },
    ],
    source: (slovakiaResidenceRules.sources as readonly RouteSource[]).find(
      (source) => source.id === "iom-study-residence-application",
    )!,
  },
  {
    code: "CZ",
    name: "Czechia",
    times: [
      { id: "cz-study", label: "Study", days: czechiaResidenceRules.study.processingDays },
      { id: "cz-work", label: "Work, employee card", days: czechiaResidenceRules.work.employeeCardComplexProcessingDays },
      { id: "cz-business", label: "Business visa", days: CZ_BUSINESS_VISA_DAYS },
      { id: "cz-family", label: "Family, through an embassy", days: CZ_FAMILY_EMBASSY_DAYS },
    ],
    source: (czechiaSources as readonly RouteSource[]).find((source) => source.id === "cz-ipc-time-limits")!,
  },
];

export const longestDecision = Math.max(...decisionTimes.flatMap((country) => country.times.map((time) => time.days)));
