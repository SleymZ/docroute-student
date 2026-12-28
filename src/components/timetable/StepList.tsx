"use client";

import { useRouteProgress } from "@/hooks/useRouteProgress";
import type { RouteSource, RouteStage } from "@/types/route-preview";

import styles from "./StepList.module.css";

/** The publisher names a source; two pages of one publisher in the same step
 *  need their own titles. */
function namedSources(sources: readonly RouteSource[]) {
  return sources.map((source) => {
    const twins = sources.filter((other) => other.publisher === source.publisher).length;
    return { source, name: twins > 1 ? source.title : source.publisher };
  });
}

/** Every step of a plan with its official page. Steps can be ticked off:
 *  on this device, or in the account of someone who is signed in. */
export function StepList({
  stages,
  sources,
  progressKey,
}: {
  stages: readonly RouteStage[];
  sources: readonly RouteSource[];
  progressKey: string;
}) {
  const progress = useRouteProgress(progressKey);
  const byId = new Map(sources.map((source) => [source.id, source]));

  return (
    <div className={styles.stages}>
      {stages.map((stage) => {
        const doable = stage.tasks.filter((task) => task.status === "action" || task.status === "attention");
        const done = doable.filter((task) => progress.values.has(task.id)).length;
        return (
          <section key={stage.id} className={styles.stage} aria-labelledby={`stage-${stage.id}`}>
            <header>
              <h3 id={`stage-${stage.id}`}>{stage.title}</h3>
              <p>{stage.timing}</p>
              {doable.length ? (
                <p className={styles.count} translate="no">
                  {done}/{doable.length}
                </p>
              ) : null}
            </header>
            <ol>
              {stage.tasks.map((task) => {
                const tickable = task.status === "action" || task.status === "attention";
                const checked = progress.values.has(task.id);
                return (
                  <li key={task.id} data-done={checked || undefined}>
                    {tickable ? (
                      <input
                        type="checkbox"
                        id={`step-${task.id}`}
                        checked={checked}
                        onChange={() => void progress.toggle(task.id)}
                      />
                    ) : (
                      <span className={styles.note} aria-hidden="true" />
                    )}
                    <div>
                      <h4>{tickable ? <label htmlFor={`step-${task.id}`}>{task.title}</label> : task.title}</h4>
                      {task.dueLabel ? <p className={styles.due}>{task.dueLabel}</p> : null}
                      <p>{task.description}</p>
                      {task.sourceIds.length ? (
                        <p className={styles.sources}>
                          {namedSources(task.sourceIds.flatMap((id) => byId.get(id) ?? [])).map(({ source, name }) => (
                            <a key={source.id} href={source.url} target="_blank" rel="noreferrer">
                              {name}
                            </a>
                          ))}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
