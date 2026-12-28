import type { Metadata } from "next";
import Link from "next/link";
import { PenLine } from "lucide-react";

import { Header } from "@/components/Header";
import { StoryCard, storyCountryName } from "@/components/StoryCard";
import { prepareServerLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/page-metadata";
import { PageHead } from "@/components/page/PageHead";
import styles from "@/components/Stories.module.css";
import {
  storyPurposeLabels,
  storyPurposes,
  type PublicProfile,
  type StoryEngagement,
  type StoryPhoto,
} from "@/lib/stories";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  countPendingStories,
  countPendingComments,
  isStoryModerator,
  loadEngagement,
  loadOwnStories,
  loadStoryPhotos,
  loadPublicProfiles,
  loadPublishedStories,
} from "@/lib/supabase/stories";

export const dynamic = "force-dynamic";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/stories",
    title: "Moving stories",
    description:
      "Real stories from people who moved to study, work or join family in Europe with DocRoute.",
  });
}

type RawSearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function StoriesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await prepareServerLocale();
  const raw = await searchParams;
  const purposeParam = first(raw.purpose);
  const purpose = storyPurposes.find((item) => item === purposeParam);
  const toParam = first(raw.to)?.toUpperCase();
  const to = toParam && /^[A-Z]{2}$/.test(toParam) ? toParam : undefined;

  let stories: Awaited<ReturnType<typeof loadPublishedStories>> = [];
  let authors = new Map<string, PublicProfile>();
  let photos = new Map<string, StoryPhoto[]>();
  let engagement = new Map<string, StoryEngagement>();
  let failed = false;
  // signed-in extras: own stories not yet public, and the moderator queue
  let ownWaiting = 0;
  let reviewQueue: number | null = null;
  let commentQueue = 0;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      stories = await loadPublishedStories(supabase, { purpose, toCountryCode: to });
      authors = await loadPublicProfiles(
        supabase,
        stories.map((story) => story.user_id),
      );
    } catch {
      failed = true;
    }
    if (!failed && stories.length) {
      // photos and counts are extras: the stories still show without them
      const supabase = await createSupabaseServerClient();
      const ids = stories.map((story) => story.id);
      [photos, engagement] = await Promise.all([
        loadStoryPhotos(supabase, ids).catch(() => new Map<string, StoryPhoto[]>()),
        loadEngagement(supabase, ids).catch(() => new Map<string, StoryEngagement>()),
      ]);
    }
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const [own, moderator] = await Promise.all([
          loadOwnStories(supabase, user.id),
          isStoryModerator(supabase),
        ]);
        ownWaiting = own.filter((story) => story.status !== "published").length;
        if (moderator) {
          [reviewQueue, commentQueue] = await Promise.all([
            countPendingStories(supabase),
            countPendingComments(supabase).catch(() => 0),
          ]);
        }
      }
    } catch {
      // the extras are optional; the public list above still shows
    }
  }

  function filterHref(next: { purpose?: string; to?: string }) {
    const params = new URLSearchParams();
    if (next.purpose) params.set("purpose", next.purpose);
    if (next.to) params.set("to", next.to);
    const query = params.toString();
    return query ? `/stories?${query}` : "/stories";
  }

  return (
    <main>
      <Header />
      <PageHead country="DE" thing="civil">
        <h1>People who made the move</h1>
        <p>
          Stories from DocRoute users who moved to study, work, join family
          or start a business, with their photos. Each story and comment is
          read before it is published.
          Personal experience, not legal advice: rules change, so check
          your own route.
        </p>
        <Link href="/stories/new" className={styles.primary}>
          <PenLine size={16} aria-hidden="true" />
          Share your story
        </Link>
      </PageHead>
      <div className={styles.page}>

        {reviewQueue !== null && (
          <p className={styles.notice}>
            Moderator:{" "}
            <Link href="/stories/review">
              {reviewQueue === 1
                ? "1 story is waiting for review"
                : `${reviewQueue} stories are waiting for review`}
            </Link>
            {commentQueue > 0 && (
              <>
                {", "}
                <Link href="/stories/review/comments">
                  {commentQueue === 1
                    ? "1 comment is waiting"
                    : `${commentQueue} comments are waiting`}
                </Link>
              </>
            )}
            .
          </p>
        )}
        {ownWaiting > 0 && (
          <p className={styles.notice}>
            {ownWaiting === 1
              ? "You have 1 story that is not public yet."
              : `You have ${ownWaiting} stories that are not public yet.`}{" "}
            Only you can see {ownWaiting === 1 ? "it" : "them"} until reviewed:{" "}
            <Link href="/stories/new#your-stories">see, edit or delete your stories</Link>.
          </p>
        )}

        {(stories.length > 0 || purpose || to) && (
          <nav className={styles.filters} aria-label="Filter stories">
            <Link
              href={filterHref({ to })}
              className={styles.chip}
              aria-current={!purpose ? "true" : undefined}
            >
              All reasons
            </Link>
            {storyPurposes.map((item) => (
              <Link
                key={item}
                href={filterHref({ purpose: item, to })}
                className={styles.chip}
                aria-current={purpose === item ? "true" : undefined}
              >
                {storyPurposeLabels[item]}
              </Link>
            ))}
            {to && (
              <Link href={filterHref({ purpose })} className={styles.chip} aria-current="true">
                To {storyCountryName(to)} ✕
              </Link>
            )}
          </nav>
        )}

        {failed ? (
          <div className={styles.empty}>
            <h2>Stories could not be loaded</h2>
            <p>Reload the page in a moment.</p>
          </div>
        ) : stories.length === 0 ? (
          <section className={styles.first}>
            <h2>{purpose || to ? "No stories here yet" : "Nobody has told their story yet"}</h2>
            <p>Yours can be the first. This helps the next person most:</p>
            <ul>
              <li>What you applied for, and at which office.</li>
              <li>How long the decision really took.</li>
              <li>What you would do differently now.</li>
            </ul>
          </section>
        ) : (
          <div className={styles.grid}>
            {stories.map((story) => (
              <StoryCard
                key={story.id}
                story={story}
                author={authors.get(story.user_id) ?? null}
                photos={photos.get(story.id)}
                engagement={engagement.get(story.id) ?? { likes: 0, comments: 0 }}
                href={`/stories/${story.id}`}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
