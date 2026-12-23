import type { NextRequest } from "next/server";

import { isLocale } from "@/i18n/config";
import { catalogFor, getLocale } from "@/i18n/server";
import { translateText } from "@/i18n/translate";
import { getAdmissionDate } from "@/lib/admission-date";
import { timetableIcs } from "@/lib/ics";
import { slugOf } from "@/lib/plan-pages";
import { getSiteUrl } from "@/lib/site-url";
import { buildTimetable, parseTimetableQuery } from "@/lib/timetable";

/** "Add to my calendar": the timetable of the answers in the address. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const lang = params.get("lang");
  const locale = isLocale(lang) ? lang : await getLocale();
  const catalog = catalogFor(locale);
  const today = getAdmissionDate();
  const timetable = buildTimetable(parseTimetableQuery(params, today, { from: "ZZ", anyPassport: true }), today);
  const body = timetableIcs(timetable, {
    t: (text) => translateText(catalog, text),
    locale,
    siteUrl: getSiteUrl(),
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      // Inline, so a phone offers its calendar instead of the downloads.
      "Content-Disposition": `inline; filename="docroute-${slugOf(timetable.toName)}.ics"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
