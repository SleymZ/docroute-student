import type { Metadata } from "next";
import { OPEN_BETA } from "@/lib/access";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Cloud } from "lucide-react";

import { AccountView } from "./AccountView";
import { MoveProfileCard } from "@/components/match/MoveProfileCard";
import { Header } from "@/components/Header";
import catalog from "@/data/universities.json";
import { verifiedPrograms } from "@/data/verified-programs";
import { getLocale, prepareServerLocale } from "@/i18n/server";
import { translatedMetadata } from "@/lib/page-metadata";
import { ordersUrl, whopConfig } from "@/lib/whop";
import { loadApplicantProfile } from "@/lib/supabase/applicant-profile";
import { loadMoveProfile, type SavedMoveProfile } from "@/lib/supabase/move-profile";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadPublicProfile } from "@/lib/supabase/stories";
import { loadSavedUniversityIds } from "@/lib/supabase/user-memory";
import type { ApplicantProfile } from "@/types/admission";

import styles from "./AccountPage.module.css";

const metadata: Metadata = {
  title: "My profile",
  description: "Your profile, your move plans and your saved universities.",
  robots: {
    index: false,
    follow: false,
  },
};

export function generateMetadata() {
  return translatedMetadata(metadata);
}


async function loadWorkspaceMemory(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
) {
  try {
    const [savedIds, progress] = await Promise.all([
      loadSavedUniversityIds(supabase, userId),
      supabase
        .from("route_task_progress")
        .select("task_id", { count: "exact", head: true })
        .eq("user_id", userId),
    ]);

    if (progress.error) throw progress.error;

    return {
      available: true as const,
      savedIds,
      completedSteps: progress.count ?? 0,
    };
  } catch {
    return { available: false as const, savedIds: [], completedSteps: 0 };
  }
}

type PlanRow = {
  plan: "free" | "plus";
  plus_until: string | null;
  source: "manual" | "beta" | "payment";
  whop_status: string | null;
  whop_manage_url: string | null;
};

async function loadPlan(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
): Promise<PlanRow | null> {
  try {
    const { data } = await supabase
      .from("account_plans")
      .select("plan, plus_until, source, whop_status, whop_manage_url")
      .eq("user_id", userId)
      .maybeSingle();
    return (data as PlanRow | null) ?? null;
  } catch {
    return null;
  }
}

/** "Plan: Free · See Plus" or "Plan: Plus until … · Manage on Whop". */
function renderPlanLine(plan: PlanRow | null, locale: string) {
  const active = plan?.plan === "plus" && (!plan.plus_until || Date.parse(plan.plus_until) > Date.now());
  if (!active && OPEN_BETA) {
    return <p className={styles.planLine}>Everything is free during the beta.</p>;
  }
  if (!active) {
    return (
      <p className={styles.planLine}>
        Plan: Free · <Link href="/plus">See Plus</Link>
      </p>
    );
  }
  const until = plan.plus_until
    ? new Date(plan.plus_until).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })
    : null;
  if (plan.source !== "payment") {
    return <p className={styles.planLine}>{until ? <>Plan: Plus (beta) until {until}</> : <>Plan: Plus (beta)</>}</p>;
  }
  const manage = plan.whop_manage_url ?? ordersUrl(whopConfig());
  const ending = plan.whop_status === "canceling" || plan.whop_status === "canceled" || plan.whop_status === "completed";
  return (
    <p className={styles.planLine}>
      {ending ? until ? <>Plan: Plus until {until}</> : <>Plan: Plus</> : <>Plan: Plus · renews automatically</>}
      {" · "}
      <a href={manage} target="_blank" rel="noreferrer">
        Manage or cancel on Whop
      </a>
    </p>
  );
}

export default async function AccountPage() {
  await prepareServerLocale();
  if (!isSupabaseConfigured()) {
    return (
      <main>
        <Header />
        <section className={styles.emptyState}>
          <Cloud size={34} aria-hidden="true" />
          <h1>Connect Supabase to activate profiles</h1>
          <p>
            Add the project URL and publishable key to your local environment.
          </p>
        </section>
      </main>
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth?mode=login&next=/account");
  }

  let profile: ApplicantProfile | null = null;
  let profileError = false;
  try {
    profile = await loadApplicantProfile(supabase, user.id);
  } catch {
    profileError = true;
  }

  let moveProfile: SavedMoveProfile | null = null;
  let moveProfileUnavailable = false;
  try {
    moveProfile = await loadMoveProfile(supabase, user.id);
  } catch {
    moveProfileUnavailable = true;
  }

  const memory = await loadWorkspaceMemory(supabase, user.id);
  const plan = await loadPlan(supabase, user.id);
  const locale = await getLocale();
  const publicProfile = await loadPublicProfile(supabase, user.id).catch(
    () => null,
  );
  const savedUniversities = memory.savedIds
    .map((id) => catalog.universities.find((university) => university.id === id))
    .filter((university) => university !== undefined);

  return (
    <AccountView
      userId={user.id}
      email={user.email ?? ""}
      planLine={renderPlanLine(plan, locale)}
      publicProfile={publicProfile}
      moveCard={<MoveProfileCard saved={moveProfile} unavailable={moveProfileUnavailable} />}
      studyProfile={profile}
      studyProfileError={profileError}
      savedUniversities={savedUniversities.map((university) => ({
        id: university.id,
        name:
          verifiedPrograms.find((program) => program.universityId === university.id)
            ?.universityName ?? university.name,
        country: university.country,
        countryCode: university.countryCode,
      }))}
      savedAvailable={memory.available}
    />
  );
}

