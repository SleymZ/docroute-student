import Link from "next/link";
import type { ReactNode } from "react";

import { unlitAt, type SillThing } from "@/lib/house";

import house from "./House.module.css";
import { HouseWindow } from "./HouseWindow";
import styles from "./Places.module.css";

/** Windows in a row on a wall, each with its name on a plate and a few words
 *  under it. On a phone the words stand beside the window. */
export function Places({ children }: { children: ReactNode }) {
  return <ul className={styles.places}>{children}</ul>;
}

/** What happens when the window is pressed: the last words in its link. */
export function Act({ children }: { children: ReactNode }) {
  return <p className={styles.act}>{children}</p>;
}

/** One of them. The window and its words are one link; `more` stands under
 *  it and may hold links of its own. */
export function Place({
  title,
  href,
  thing,
  lit,
  index,
  children,
  more,
}: {
  title: string;
  /** Where the window leads. Another site opens beside this one. */
  href: string | null;
  /** What stands on the sill of the lit window. */
  thing: SillThing;
  lit: boolean;
  index: number;
  children: ReactNode;
  more?: ReactNode;
}) {
  const inside = (
    <>
      <HouseWindow
        set={lit ? "step" : "closed"}
        name={lit ? thing : unlitAt(index)}
        sizes="(max-width: 700px) 112px, 270px"
      />
      <div className={styles.about}>
        <h2 className={house.plate}>{title}</h2>
        {children}
      </div>
    </>
  );
  return (
    <li>
      {href === null ? (
        <div>{inside}</div>
      ) : /^https?:/.test(href) ? (
        <a href={href} target="_blank" rel="noreferrer">
          {inside}
        </a>
      ) : (
        <Link href={href}>{inside}</Link>
      )}
      {more ? <div className={styles.more}>{more}</div> : null}
    </li>
  );
}
