import type { ReactNode } from "react";

import { HouseWindow } from "@/components/house/HouseWindow";
import { paint, type SillThing } from "@/lib/house";

import styles from "./PageHead.module.css";

const sizes = "(max-width: 700px) 104px, 250px";

/**
 * The top floor of an inner page: the painted wall right under the cornice,
 * the heading lettered on it, and one window with the thing the page is
 * about. `children` is the heading and what explains it; `below` is anything
 * that needs the full width of the wall.
 */
export function PageHead({
  thing,
  country = "SK",
  unlit = false,
  view,
  headingFirst = false,
  children,
  below,
}: {
  /** What stands in the window. */
  thing?: SillThing;
  /** Whose paint the wall wears. */
  country?: string;
  /** Nobody home: a dark window, for pages that do not exist. */
  unlit?: boolean;
  /** Something else in place of the window. */
  view?: ReactNode;
  /** On a phone the heading takes the whole width and the window stands
   *  beside the text under it: for headings with a very long word. */
  headingFirst?: boolean;
  children: ReactNode;
  below?: ReactNode;
}) {
  const picture =
    view ??
    (unlit ? (
      <HouseWindow set="closed" name="00" sizes={sizes} />
    ) : thing ? (
      <HouseWindow set="step" name={thing} sizes={sizes} />
    ) : null);
  return (
    <>
      <header className={`wall ${styles.head}`} style={paint(country)}>
        <div className={styles.inner} data-heading-first={headingFirst || undefined}>
          {picture ? <div className={view ? styles.wide : styles.view}>{picture}</div> : null}
          <div className={styles.words}>{children}</div>
          {below ? <div className={styles.below}>{below}</div> : null}
        </div>
      </header>
      <div className="belt" aria-hidden="true" />
    </>
  );
}
