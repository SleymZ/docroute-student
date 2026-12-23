import map from "@/data/coverage-map.json";
import type { CoverageLevel, CoverageRow } from "@/lib/coverage";

import styles from "./CoverageMap.module.css";

/** Dot map of the EU on the yellow sheet: red where there are exact dates,
 *  black where steps are checked. The table under it says the same. */
export function CoverageMap({ rows }: { rows: readonly CoverageRow[] }) {
  const level = new Map(rows.map((row) => [row.code, row.best]));
  const dots = map.dots as Record<string, string>;
  const labels = map.labels as unknown as Record<string, [number, number]>;
  const groups: Record<CoverageLevel | "other", string> = { dates: "", steps: "", links: "", other: "" };
  for (const [code, path] of Object.entries(dots)) groups[level.get(code) ?? "other"] += path;

  return (
    <div className={styles.sheet} aria-hidden="true">
      <svg viewBox={`0 0 ${map.width} ${map.height}`} fill="none" strokeLinecap="round" strokeWidth={map.step * 0.62}>
        {(Object.keys(groups) as (keyof typeof groups)[]).map((key) => (
          <path key={key} d={groups[key]} data-level={key} />
        ))}
        {rows
          .filter((row) => row.best !== "links" && labels[row.code])
          .map((row) => (
            <text key={row.code} x={labels[row.code][0]} y={labels[row.code][1]} data-level={row.best}>
              {row.name}
            </text>
          ))}
      </svg>
    </div>
  );
}
