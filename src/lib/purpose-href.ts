import { thirdCountryStudySource } from "@/data/study-residence-links";
import { purposeRoute } from "@/lib/countries";
import type { CoveragePurpose } from "@/lib/coverage";
import { planPagePath } from "@/lib/plan-pages";
import { hasPlanPage } from "@/lib/plan-steps";

/** The page behind a reason to move: the plan where the steps are checked,
 *  otherwise the checklist of official links or the official page itself. */
export function purposeHref(code: string, purpose: CoveragePurpose, name: string): string | null {
  if (hasPlanPage(code, purpose)) return planPagePath(code, purpose, null);
  if (purpose !== "study") return purposeRoute(code, purpose).href;
  return thirdCountryStudySource(code, name)?.url ?? null;
}
