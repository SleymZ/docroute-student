import { formatPlanDate } from "@/lib/residence/deadlines";

/** Who published a source and when it was last checked. */
export function SourceNote({ source }: { source: { publisher: string; authority?: string; checkedAt: string } }) {
  const date = formatPlanDate(source.checkedAt);
  return source.authority === "official" ? (
    <span>
      <span>{source.publisher}</span> (official), checked {date}
    </span>
  ) : (
    <span>
      <span>{source.publisher}</span>, checked {date}
    </span>
  );
}
