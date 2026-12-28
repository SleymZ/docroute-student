import styles from "./WorkRouteScreen.module.css";

/** How many steps are ticked and where the ticks are kept. The windows above
 *  show the same stage by stage, so there is no bar and no percentage. */
export function StepsDone({
  done,
  total,
  progress,
}: {
  done: number;
  total: number;
  progress: { loading: boolean; error: string | null; syncing: boolean; signedIn: boolean };
}) {
  return (
    <div className={styles.progress}>
      <strong>
        {done} of {total} steps done
      </strong>
      <p data-error={progress.error ? "" : undefined}>
        {progress.loading
          ? "Loading your progress…"
          : progress.error
            ? "Sync is unavailable. Progress is still saved on this device."
            : progress.syncing
              ? "Saving progress…"
              : progress.signedIn
                ? "Progress syncs with your account."
                : "Progress is saved on this device."}
      </p>
    </div>
  );
}
