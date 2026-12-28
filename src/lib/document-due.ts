import type { AdmissionProgram, ApplicationDocument } from "@/types/admission";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${value}T00:00:00Z`),
  );
}

/**
 * When a document is due, in words: its own dates if the faculty gives them,
 * otherwise the date of the stage it belongs to.
 *
 * `admissionDate` is one key date and not always an exam (a ranking, the last
 * day for results). Where the entrance step has dates of its own and the
 * document is the only one of that stage, those dates are the exact ones.
 */
export function documentDue(program: AdmissionProgram, document: ApplicationDocument): string {
  if (document.dueLabel) return document.dueLabel;
  if (document.due === "application") return `By ${formatDate(program.application.deadline)}`;
  if (document.due === "enrolment") return "By enrolment";
  const alone = program.documents.filter((item) => item.due === "admission-day").length === 1;
  return program.genericRules && alone
    ? program.genericRules.entrance.dueLabel
    : `By ${formatDate(program.application.admissionDate)}`;
}

export type DueGroup = {
  when: string;
  items: ReadonlyArray<Pick<ApplicationDocument, "id" | "title" | "description" | "sourceIds" | "conditional">>;
};

const STAGES = ["application", "admission-day", "enrolment"] as const;

/**
 * Documents under the day they are due, in the order of the admission. A
 * programme that asks for no paper at its entrance step still has the step
 * itself (an exam, a ranking), so with `entrance` it stands there with its
 * own dates.
 */
export function documentsByDay(
  program: AdmissionProgram,
  documents: readonly ApplicationDocument[],
  { entrance: withEntrance }: { entrance: boolean },
): DueGroup[] {
  const groups: Array<{ when: string; items: Array<DueGroup["items"][number]> }> = [];
  for (const stage of STAGES) {
    const own = new Map<string, Array<DueGroup["items"][number]>>();
    for (const document of documents.filter((item) => item.due === stage)) {
      const when = documentDue(program, document);
      own.set(when, [...(own.get(when) ?? []), document]);
    }
    const entrance = withEntrance ? program.genericRules?.entrance : undefined;
    if (stage === "admission-day" && entrance && !program.documents.some((item) => item.due === stage)) {
      own.set(entrance.dueLabel, [
        { id: "entrance", title: entrance.label, description: entrance.text, sourceIds: entrance.sourceIds },
      ]);
    }
    for (const [when, items] of own) groups.push({ when, items });
  }
  return groups;
}
