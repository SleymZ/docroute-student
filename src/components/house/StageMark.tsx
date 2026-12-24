import type { RouteTaskStatus } from "@/types/route-preview";

import styles from "./House.module.css";
import { StageWindow } from "./StageWindow";

/** The window of a stage beside its heading, the same one as in the strip on
 *  top: lit when every step of the stage that can be ticked is ticked. */
export function StageMark({
  index,
  tasks,
  completed,
}: {
  index: number;
  tasks: readonly { id: string; status: RouteTaskStatus }[];
  completed: ReadonlySet<string>;
}) {
  const steps = tasks.filter((task) => task.status === "action" || task.status === "attention");
  return (
    <span className={styles.mark}>
      <StageWindow index={index} done={steps.length > 0 && steps.every((task) => completed.has(task.id))} />
    </span>
  );
}
