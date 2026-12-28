import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Header } from "@/components/Header";
import { StageWindow } from "@/components/house/StageWindow";
import { purposeThings } from "@/components/match/labels";
import page from "@/components/page/Page.module.css";
import { PageHead } from "@/components/page/PageHead";
import { PlusFeature } from "@/components/Plus";
import { RemoveMyRoute } from "@/components/RemoveMyRoute";
import { prepareServerLocale } from "@/i18n/server";
import { tierFromPlan } from "@/lib/access";
import { normaliseRoutePath } from "@/lib/confirmed-route";
import { flagSrc } from "@/lib/flags";
import { translatedMetadata } from "@/lib/page-metadata";
import { formatPlanDate } from "@/lib/residence/deadlines";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { countCompletedSteps, loadConfirmedRoute } from "@/lib/supabase/confirmed-route";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import styles from "./MyRoute.module.css";

export const dynamic = "force-dynamic";

const metadata: Metadata = {
  title: "My route",
  robots: { index: false, follow: false },
};

export function generateMetadata() {
  return translatedMetadata(metadata);
}

/** How many windows stand side by side: the house gets wider with the number
 *  of steps, never taller than four floors on a usual route. */
function columnsFor(steps: number) {
  return steps <= 8 ? 4 : steps <= 15 ? 5 : steps <= 24 ? 6 : 8;
}

export default async function MyRoutePage() {
  await prepareServerLocale();
  if (!isSupabaseConfigured()) redirect("/");

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth?mode=login&next=/my-route");

  // My route is a Plus feature; without Plus the empty state explains it.
  const { data: planRow } = await supabase
    .from("account_plans")
    .select("plan, plus_until")
    .eq("user_id", user.id)
    .maybeSingle();
  const plus = tierFromPlan(planRow) === "plus";

  let failed = false;
  let route: Awaited<ReturnType<typeof loadConfirmedRoute>> = null;
  let done = 0;
  try {
    route = await loadConfirmedRoute(supabase, user.id);
    if (route?.routeKey) done = await countCompletedSteps(supabase, user.id, route.routeKey, route.stepIds);
  } catch {
    failed = true;
  }

  // Only our own route pages are opened from here (the database checks the
  // same rule).
  const href = route ? normaliseRoutePath(route.routePath) : null;

  if (failed || !route || !href) {
    return (
      <main>
        <Header />
        <PageHead unlit>
          <h1>My route</h1>
          {failed ? (
            <p>My route could not be loaded. Reload the page in a moment.</p>
          ) : plus ? (
            <>
              <p>
                Nothing is saved yet. Open a route and press <strong>Save to My route</strong> beside its steps: it will
                wait here with your ticks and your move date.
              </p>
              <div className={styles.actions}>
                <Link href="/" className="primary-button">
                  Build my route
                </Link>
                <Link href="/countries" className="secondary-button">
                  All countries
                </Link>
              </div>
            </>
          ) : (
            <>
              <p>My route is part of Plus</p>
              <PlusFeature feature="save" />
            </>
          )}
        </PageHead>
      </main>
    );
  }

  const total = route.stepIds.length;
  const moveDate = new URL(href, "https://docroute.invalid").searchParams.get("move");

  return (
    <main>
      <Header />
      <PageHead
        country={route.countryCode}
        thing={purposeThings[route.purpose]}
        view={
          total > 0 ? (
            // One window for every step; the light is on in the finished ones.
            <span className={styles.facade} style={{ gridTemplateColumns: `repeat(${columnsFor(total)}, minmax(0, 1fr))` }}>
              {route.stepIds.map((step, index) => (
                <StageWindow key={step} index={index} done={index < done} />
              ))}
            </span>
          ) : undefined
        }
      >
        <h1>My route</h1>
        <p data-about="">
          <Image src={flagSrc(route.countryCode)} alt="" width={40} height={30} unoptimized />
          <span>
            <strong>{route.title}</strong>
            {total > 0 ? (
              <span>
                {done} of {total} steps done
              </span>
            ) : null}
          </span>
        </p>
        {total > 0 ? <p>Tick a step on the page of the route, and a window lights up here.</p> : null}
        <div className={styles.actions}>
          <Link href={href} className="primary-button">
            Open my route
          </Link>
        </div>
      </PageHead>

      <div className={`page-container ${page.page}`}>
        <dl className={page.facts}>
          <div>
            <dt>Move date</dt>
            <dd>
              {moveDate ? (
                formatPlanDate(moveDate)
              ) : (
                <>Not chosen yet. Choose it on the page of the route, and every step gets its day.</>
              )}
            </dd>
          </div>
          <div>
            <dt>Saved</dt>
            <dd>{formatPlanDate(route.confirmedAt.slice(0, 10))}</dd>
          </div>
          <div>
            <dt>Another route</dt>
            <dd>
              Open it and press <strong>Save to My route</strong>. It takes the place of this one; your ticks stay on both.
            </dd>
            <dd className={styles.remove}>
              <RemoveMyRoute userId={user.id} />
            </dd>
          </div>
        </dl>
        <p className={styles.note}>
          Rules can change: each step shows its official source and the date DocRoute checked it.
        </p>
      </div>
    </main>
  );
}
