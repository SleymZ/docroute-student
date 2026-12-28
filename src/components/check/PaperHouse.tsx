import type { CSSProperties } from "react";

import { HouseWindow } from "@/components/house/HouseWindow";
import house from "@/components/house/House.module.css";
import type { Locale } from "@/i18n/config";
import { paint, unlitAt } from "@/lib/house";
import { recordCountry, type FilingQuery, type PaperResult } from "@/lib/paper-check";
import { fullDay } from "@/lib/timetable-format";

import styles from "./Check.module.css";

export const paperAnchor = (id: string) => `paper-${id.replace(":", "-").toLowerCase()}`;

/**
 * The folder as a house of the country it is for: a window for each paper.
 * It lights up when the paper will be accepted on the chosen day, and the
 * attic when all of them are.
 */
export function PaperHouse({
  query,
  results,
  complete,
  locale,
  still = false,
}: {
  query: FilingQuery;
  results: readonly PaperResult[];
  complete: boolean;
  locale: Locale;
  /** Only a picture: the list beside it says the same in words. */
  still?: boolean;
}) {
  // Three windows on every floor, and what is left beside the door.
  const ground = results.length % 3;
  const floors = Math.floor(results.length / 3) + 1;
  const country = query.to.toLowerCase();
  const windows = results.map((result, index) => {
    const { paper, ready } = result;
    const place = recordCountry(paper);
    const picture = (
      <>
        <HouseWindow set="closed" name={unlitAt(index)} sizes="110px" />
        {ready ? <HouseWindow set="step" name={paper.thing} sizes="110px" className={house.lit} /> : null}
      </>
    );
    if (still) {
      return (
        <li key={paper.id}>
          <span>{picture}</span>
        </li>
      );
    }
    return (
      <li key={paper.id}>
        <a href={`#${paperAnchor(paper.id)}`}>
          {picture}
          <span className="sr-only">
            <span>{paper.title}</span>
            {place ? (
              <>
                {" "}
                (<span>{place}</span>)
              </>
            ) : null}
            : <span>{ready ? "Ready" : "Not ready"}</span>
          </span>
        </a>
      </li>
    );
  });
  const door = (
    <li key="door" className={styles.door} data-alone={ground === 0 || undefined} aria-hidden="true">
      {(["day", "night"] as const).map((light) => (
        // The picture is cut to size already (HouseWindow.tsx).
        // eslint-disable-next-line @next/next/no-img-element
        <img key={light} data-light={light} src={`/house/door-${light}.webp`} width={720} height={826} alt="" loading="lazy" decoding="async" />
      ))}
    </li>
  );
  windows.splice(ground === 2 ? results.length - 1 : results.length, 0, door);

  return (
    <div
      className={styles.house}
      style={{ ...paint(query.to), "--floors": floors } as CSSProperties}
      data-house={query.to}
      aria-hidden={still || undefined}
    >
      <div className={styles.roof} aria-hidden="true">
        <span className="painted" />
        <HouseWindow set="gable" name={country} nightName={complete ? country : `${country}-dark`} sizes="300px" />
      </div>
      <div className={`painted ${styles.facade}`}>
        <p className={`${house.plate} ${styles.day}`}>
          <small>You apply on</small>
          <b translate="no">{fullDay(query.on, locale)}</b>
        </p>
        <ol>{windows}</ol>
      </div>
    </div>
  );
}
