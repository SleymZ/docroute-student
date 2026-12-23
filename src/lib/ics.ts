import { fullDay } from "@/lib/timetable-format";
import { timetableParams, type Stop, type Timetable } from "@/lib/timetable";
import { planPath } from "@/lib/plan-pages";
import { hasPlanPage } from "@/lib/plan-steps";
import { localizedPath, type Locale } from "@/i18n/config";

// The timetable as an iCalendar file (RFC 5545): every dated step becomes an
// all-day event with reminders, so the person's own phone reminds them. No
// e-mail address and no account are needed for that.

const escapeText = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Lines are at most 75 octets; longer ones continue after CRLF + space. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (size + bytes > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += character;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const compact = (iso: string) => iso.replace(/-/g, "");

function nextDay(iso: string) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

type CalendarEvent = { id: string; date: string; title: string; text: string; reminders: number[] };

export function timetableEvents(timetable: Timetable, t: (text: string) => string): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const undated = timetable.stops.filter((stop) => !stop.on && !stop.to && stop.when);
  const describe = (stop: Stop) =>
    [t(stop.detail), stop.source ? `${stop.source.publisher}: ${stop.source.url}` : ""].filter(Boolean).join("\n");

  for (const stop of timetable.stops) {
    if (stop.on) {
      events.push({
        id: stop.id,
        date: stop.on,
        title: t(stop.title),
        text: undated.map((item) => `${t(item.title)}: ${t(item.when!)}`).join("\n"),
        reminders: [7],
      });
      continue;
    }
    // A window has two days that matter: when it opens and when it ends.
    if (stop.from && stop.to && stop.from >= timetable.today && stop.from < stop.to) {
      events.push({
        id: `${stop.id}-start`,
        date: stop.from,
        title: `${t(stop.title)}: ${t(stop.id === "record" ? "from today" : "the first deadline")}`,
        text: describe(stop),
        reminders: [1],
      });
    }
    // The last day counts until it is over.
    if (stop.to && stop.to >= timetable.today) {
      events.push({
        id: stop.id,
        date: stop.to,
        title: `${t(stop.title)}: ${t("last day")}`,
        text: describe(stop),
        reminders: stop.kind === "after" ? [1] : [30, 7, 1],
      });
    }
  }
  return events;
}

export function timetableIcs(
  timetable: Timetable,
  options: { t: (text: string) => string; locale: Locale; siteUrl: string; now?: Date },
): string {
  const { t, locale, siteUrl } = options;
  const { query } = timetable;
  const stamp = (options.now ?? new Date()).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  // Where the site has no page of steps, the home page shows the answers.
  const page = hasPlanPage(query.to, query.purpose)
    ? `${siteUrl}${localizedPath(planPath(query), locale)}`
    : `${siteUrl}${localizedPath("/", locale)}?${timetableParams(query).toString()}`;
  const name = `${t(timetable.fromName)} → ${t(timetable.toName)}, ${fullDay(query.on, locale)}`;
  const key = [query.from, query.to, query.purpose, query.field ?? "any"].join("-").toLowerCase().replace(/[^a-z0-9-]+/g, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DocRoute//Timetable//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(`DocRoute: ${name}`)}`,
  ];
  for (const event of timetableEvents(timetable, t)) {
    lines.push(
      "BEGIN:VEVENT",
      // The same answers give the same id, so a second import after a new
      // date replaces the event instead of adding another one.
      `UID:${key}-${event.id}@docroute.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(event.date)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(event.date))}`,
      `SUMMARY:${escapeText(event.title)}`,
      `DESCRIPTION:${escapeText([event.text, page].filter(Boolean).join("\n\n"))}`,
      `URL:${page}`,
      "TRANSP:TRANSPARENT",
      ...event.reminders.flatMap((days) => [
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeText(event.title)}`,
        // Nine in the morning, that many days before the day begins.
        days === 1 ? "TRIGGER:-PT15H" : `TRIGGER:-P${days - 1}DT15H`,
        "END:VALARM",
      ]),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR", "");
  return lines.map(foldLine).join("\r\n");
}
