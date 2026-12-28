import type { FilingQuery, PaperState } from "@/lib/paper-check";
import { isIsoDate } from "@/lib/residence/deadlines";

// What a person ticked on /check. It lives only in this browser: a passport
// date or a missing record is nobody else's business.

export const PAPERS_STORAGE_KEY = "docroute:papers";

export type StoredFolder = {
  /** Other countries of the last three years, for more criminal records. */
  lived: string[];
  papers: Record<string, PaperState>;
};

export const emptyFolder: StoredFolder = { lived: [], papers: {} };

/** One folder for each case, so that a look at another purpose keeps the
 *  answers of the first. */
export const folderKey = ({ to, purpose, who }: Pick<FilingQuery, "to" | "purpose" | "who">) => `${to}-${purpose}-${who}`;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function readState(value: unknown): PaperState {
  if (!isObject(value)) return {};
  const state: PaperState = {};
  if (value.have === true) state.have = true;
  if (value.skip === true) state.skip = true;
  if (typeof value.issued === "string" && isIsoDate(value.issued)) state.issued = value.issued;
  if (typeof value.until === "string" && isIsoDate(value.until)) state.until = value.until;
  if (value.stamp === "yes" || value.stamp === "free") state.stamp = value.stamp;
  if (value.translated === "yes" || value.translated === "free") state.translated = value.translated;
  return state;
}

/** Everything stored, or nothing: a broken entry never breaks the page. */
export function readFolders(raw: string | null | undefined): Record<string, StoredFolder> {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!isObject(data)) return {};
  return Object.fromEntries(
    Object.entries(data)
      .filter((entry): entry is [string, Record<string, unknown>] => isObject(entry[1]))
      .map(([key, folder]) => [
        key,
        {
          lived: Array.isArray(folder.lived) ? folder.lived.filter((code) => /^[A-Z]{2}$/.test(String(code))).map(String) : [],
          papers: isObject(folder.papers)
            ? Object.fromEntries(Object.entries(folder.papers).map(([id, state]) => [id, readState(state)]))
            : {},
        },
      ]),
  );
}
