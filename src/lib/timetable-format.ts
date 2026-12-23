import { LOCALE_TAGS, type Locale } from "@/i18n/config";
import type { Stop } from "@/lib/timetable";

// Dates of the timetable in the visitor's language. Formatted here and not
// by the translation engine, because short months ("3 Jun") and the word
// before or after a last day differ from language to language.

const tag = (locale: Locale) => (locale === "en" ? "en-GB" : LOCALE_TAGS[locale]);

function format(iso: string, locale: Locale, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(tag(locale), { timeZone: "UTC", ...options })
    .format(new Date(`${iso}T00:00:00Z`))
    .replace(/\s?г\.$/, "");
}

/** "3 Jun", "3 июн", "6月3日". */
export function shortDay(iso: string, locale: Locale) {
  return format(iso, locale, { day: "numeric", month: "short" }).replace(/\.$/, "").replace("Sept", "Sep");
}

/** "3 June 2027" in the visitor's language. */
export function fullDay(iso: string, locale: Locale) {
  return format(iso, locale, { day: "numeric", month: "long", year: "numeric" });
}

const by: Record<Locale, (day: string) => string> = {
  en: (day) => `by ${day}`,
  ru: (day) => `до ${day}`,
  es: (day) => `hasta el ${day}`,
  zh: (day) => `${day}前`,
  hi: (day) => `${day} तक`,
};

const from: Record<Locale, (day: string) => string> = {
  en: (day) => `from ${day}`,
  ru: (day) => `с ${day}`,
  es: (day) => `desde el ${day}`,
  zh: (day) => `${day}起`,
  hi: (day) => `${day} से`,
};

/** The date of a stop and its year ("21 Feb – 31 Mar", "2027"), or null for
 *  a step that has no date. `parts` is the same text where a line may break. */
export function stopDate(stop: Stop, locale: Locale): { text: string; parts: string[]; year: string } | null {
  const date = dateOf(stop, locale);
  return date ? { ...date, parts: date.text.split(/(?<=–) /) } : null;
}

function dateOf(stop: Stop, locale: Locale): { text: string; year: string } | null {
  if (stop.on) return { text: shortDay(stop.on, locale), year: stop.on.slice(0, 4) };
  if (stop.from && stop.to) {
    const years = [stop.from.slice(0, 4), stop.to.slice(0, 4)];
    return {
      text: `${shortDay(stop.from, locale)} – ${shortDay(stop.to, locale)}`,
      year: years[0] === years[1] ? years[0] : `${years[0]}–${years[1]}`,
    };
  }
  if (stop.to) return { text: by[locale](shortDay(stop.to, locale)), year: stop.to.slice(0, 4) };
  if (stop.from) return { text: from[locale](shortDay(stop.from, locale)), year: stop.from.slice(0, 4) };
  return null;
}

/** "60 days" with the right plural in every site language. */
export function daysText(count: number, locale: Locale) {
  if (locale === "zh") return `${count}天`;
  if (locale === "hi") return `${count} दिन`;
  const rule = new Intl.PluralRules(LOCALE_TAGS[locale]).select(count);
  if (locale === "ru") return `${count} ${rule === "one" ? "день" : rule === "few" ? "дня" : "дней"}`;
  if (locale === "es") return `${count} ${rule === "one" ? "día" : "días"}`;
  return `${count} ${rule === "one" ? "day" : "days"}`;
}
