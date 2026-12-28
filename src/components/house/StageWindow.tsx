import { flatAt, unlitAt } from "@/lib/house";

import { HouseWindow } from "./HouseWindow";
import styles from "./House.module.css";

/** A stage of a route as a window. The light goes on when everything in the
 *  stage is done; the words beside it say the same. */
export function StageWindow({ index, done }: { index: number; done: boolean }) {
  return (
    <span className={styles.stage} aria-hidden="true">
      <HouseWindow set="closed" name={unlitAt(index)} sizes="80px" />
      {done ? <HouseWindow set="house" name={flatAt(index)} sizes="80px" className={styles.lit} /> : null}
    </span>
  );
}
