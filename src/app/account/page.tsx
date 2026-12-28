import type { Metadata } from "next";
import { OPEN_BETA } from "@/lib/access";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AccountView, type KeptRoute } from "./AccountView";
import { Header } from "@/components/Header";
import { PageHead } from "@/components/page/PageHead";
import catalog from "@/data/universities.json";
import { verifiedPrograms } from "@/data/verified-programs";
import { getLocale, prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { normaliseRoutePath } from "@/lib/confirmed-route";
import { translatedMetadata } from "@/lib/page-metadata";
import { ordersUrl, whopConfig } from "@/lib/whop";
import { loadApplicantProfile } from "@/lib/supabase/applicant-profile";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { countCompletedSteps, loadConfirmedRoute } from "@/lib/supabase/confirmed-route";
import { loadMoveProfile } from "@/lib/supabase/move-profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadOwnStories, loadPublicProfile } from "@/lib/supabase/stories";
import { loadSavedUniversityIds } from "@/lib/supabase/user-memory";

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

/** The saved route with how much of it is done; null when none is saved. */
async function loadRoute(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
): Promise<KeptRoute | null> {
  const route = await loadConfirmedRoute(supabase, userId);
  const href = route ? normaliseRoutePath(route.routePath) : null;
  if (!route || !href) return null;
  return {
    title: route.title,
    href,
    countryCode: route.countryCode,
    purpose: route.purpose,
    total: route.stepIds.length,
    done: route.routeKey ? await countCompletedSteps(supabase, userId, route.routeKey, route.stepIds) : 0,
  };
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

/** What the person has and, after the beta, where to change it. */
function renderPlanLine(plan: PlanRow | null, locale: string) {
  const active = plan?.plan === "plus" && (!plan.plus_until || Date.parse(plan.plus_until) > Date.now());
  if (!active && OPEN_BETA) {
    return <p>Everything is free during the beta.</p>;
  }
  if (!active) {
    return (
      <p>
        <span>Free.</span> <Link href="/plus">See Plus</Link>
      </p>
    );
  }
  const until = plan.plus_until
    ? new Date(plan.plus_until).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })
    : null;
  if (plan.source !== "payment") {
    return <p>{until ? <>Plus (beta) until {until}</> : <>Plus (beta)</>}</p>;
  }
  const manage = plan.whop_manage_url ?? ordersUrl(whopConfig());
  const ending = plan.whop_status === "canceling" || plan.whop_status === "canceled" || plan.whop_status === "completed";
  return (
    <p>
      <span>{ending ? until ? <>Plus until {until}</> : <>Plus</> : <>Plus, renews automatically</>}</span>{" "}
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
        <PageHead unlit>
          <h1>Connect Supabase to activate profiles</h1>
          <p>Add the project URL and publishable key to your local environment.</p>
        </PageHead>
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

  // One part that does not answer must not take the others with it.
  const failed = () => "failed" as const;
  const [route, moveProfile, studyProfile, stories, savedIds, plan, publicProfile, locale] = await Promise.all([
    loadRoute(supabase, user.id).catch(failed),
    loadMoveProfile(supabase, user.id).catch(failed),
    loadApplicantProfile(supabase, user.id).catch(failed),
    loadOwnStories(supabase, user.id).then((own) => own.length, failed),
    loadSavedUniversityIds(supabase, user.id).catch(failed),
    loadPlan(supabase, user.id),
    loadPublicProfile(supabase, user.id).catch(() => null),
    getLocale(),
  ]);

  return (
    <AccountView
      userId={user.id}
      email={user.email ?? ""}
      planLine={renderPlanLine(plan, locale)}
      publicProfile={publicProfile}
      route={route}
      moveProfile={moveProfile}
      studyProfile={studyProfile}
      stories={stories}
      savedUniversities={
        savedIds === "failed"
          ? savedIds
          : savedIds
              .map((id) => catalog.universities.find((university) => university.id === id))
              .filter((university) => university !== undefined)
              .map((university) => ({
                id: university.id,
                name:
                  verifiedPrograms.find((program) => program.universityId === university.id)?.universityName ??
                  university.name,
                countryCode: university.countryCode,
              }))
      }
      today={getAdmissionDate()}
      locale={locale}
    />
  );
}
