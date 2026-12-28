// Who can use what (full table in docs/ACCESS.md).
//
// Open beta (relaunch, 2026-12-23): everything on the site is free and open
// to everyone. A guest builds any route, sees every step with its dates and
// saves the PDF. An account is needed only for what has to be stored:
// My route, the saved move profile and writing a story.
//
// The three plans below (guest, Free, Plus) stay in the code for the day
// Plus goes on sale. They apply when OPEN_BETA is false:
// - guest: browses universities and stories.
// - free: the first and the "Needs attention" steps of each stage, no dates,
//   no PDF/PNG, no My route.
// - plus: everything.
//
// The check of the papers (/check, 2026-12-28) is the thing people would pay
// for: docs/PAYMENTS.md. It is open to everyone during the beta too.

/** Everything open and nothing sold. The database function has_plus()
 *  follows it (migration 20261223120000_open_beta.sql): switch both. */
export const OPEN_BETA = true;

export type AccessTier = "guest" | "free" | "plus";

export type PlanFeature =
  | "browse"
  | "buildRoute"
  | "fullChecklist"
  | "dates"
  | "paperCheck"
  | "saveMyRoute"
  | "exportFiles"
  | "emailReminders";

const featureTiers: Record<PlanFeature, readonly AccessTier[]> = {
  browse: ["guest", "free", "plus"],
  buildRoute: ["free", "plus"],
  fullChecklist: ["plus"],
  dates: ["plus"],
  paperCheck: ["plus"],
  saveMyRoute: ["plus"],
  exportFiles: ["plus"],
  emailReminders: ["plus"],
};

/** Needs a place to store something, so it needs an account even when free. */
const accountFeatures: ReadonlySet<PlanFeature> = new Set(["saveMyRoute", "emailReminders"]);

export function canUse(tier: AccessTier, feature: PlanFeature, openBeta = OPEN_BETA): boolean {
  if (openBeta) return tier !== "guest" || !accountFeatures.has(feature);
  return featureTiers[feature].includes(tier);
}

/**
 * Free plan: only the important steps of each stage are open (owner decision
 * 2026-11-05). Important means the first step of the stage, which starts it,
 * and every step flagged "Needs attention". The other steps stay in place as
 * locked cards: the visitor sees that a step exists, but its title, text,
 * date and sources are never rendered, so a screenshot shows nothing.
 */
export function isImportantStep(task: { status: string }, index: number): boolean {
  return index === 0 || task.status === "attention";
}

export type StepAccess<T> = { task: T; locked: boolean };

export function stepAccess<T extends { status: string }>(
  tasks: readonly T[],
  tier: AccessTier,
  openBeta = OPEN_BETA,
): StepAccess<T>[] {
  const full = canUse(tier, "fullChecklist", openBeta);
  return tasks.map((task, index) => ({ task, locked: !full && !isImportantStep(task, index) }));
}

export function lockedStepCount(tasks: readonly { status: string }[], tier: AccessTier, openBeta = OPEN_BETA): number {
  return stepAccess(tasks, tier, openBeta).filter((item) => item.locked).length;
}

/** Ids of the steps a visitor may read (for sources lists and exports). */
export function openStepIds(
  stages: readonly { tasks: readonly { id: string; status: string }[] }[],
  tier: AccessTier,
  openBeta = OPEN_BETA,
): Set<string> {
  return new Set(
    stages.flatMap((stage) => stepAccess(stage.tasks, tier, openBeta).filter((item) => !item.locked).map((item) => item.task.id)),
  );
}

export type PlanRow = {
  plan: "free" | "plus";
  plus_until: string | null;
};

/** Every account has Plus during the open beta; afterwards only while its row
 *  says plus and the end date (if any) is ahead. */
export function tierFromPlan(
  row: PlanRow | null | undefined,
  now: Date = new Date(),
  openBeta = OPEN_BETA,
): "free" | "plus" {
  if (openBeta) return "plus";
  if (!row || row.plan !== "plus") return "free";
  if (row.plus_until && new Date(row.plus_until).getTime() <= now.getTime()) return "free";
  return "plus";
}

/**
 * Paths a guest cannot open: the ones that show or store something of the
 * person's own. Everything else is public, routes included.
 */
export function needsAccount(pathname: string, openBeta = OPEN_BETA): boolean {
  if (pathname === "/my-route" || pathname === "/account/match" || pathname === "/stories/new") return true;
  if (openBeta) return false;
  return pathname === "/route" || pathname.startsWith("/route/") || pathname === "/explore/profile";
}

export function signUpHref(nextPath: string): string {
  return `/auth?${new URLSearchParams({ mode: "signup", next: nextPath }).toString()}`;
}

export const planNames: Record<AccessTier, string> = {
  guest: "Guest",
  free: "Free",
  plus: "Plus",
};
