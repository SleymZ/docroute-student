import { formatPlanDate } from "@/lib/residence/deadlines";
import type { OfficialSource } from "@/types/admission";
import styles from "./AdmissionSources.module.css";

export function AdmissionSources({
  sourceIds,
  sources,
}: {
  sourceIds: readonly string[];
  sources: readonly OfficialSource[];
}) {
  return (
    <span className={styles.sources}>
      {sources
        .filter((source) => sourceIds.includes(source.id))
        .map((source) => (
          <a
            key={source.id}
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>{source.title}</span> · checked {formatPlanDate(source.checkedAt)}
          </a>
        ))}
    </span>
  );
}
