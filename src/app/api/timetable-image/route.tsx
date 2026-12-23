/** @jsxImportSource react */
// Plain React here: the site's own JSX runtime (@/i18n) wraps text in a
// client component, which the image renderer cannot draw.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

import { logoEuropePath, logoPlanePath, logoPlaneTransform, logoRingPath, logoSwooshPath } from "@/components/Logo";
import { isLocale, type Locale } from "@/i18n/config";
import { catalogFor } from "@/i18n/server";
import { translateText } from "@/i18n/translate";
import { getAdmissionDate } from "@/lib/admission-date";
import { fullDay, stopDate } from "@/lib/timetable-format";
import { buildTimetable, parseTimetableQuery, type Stop, type Timetable } from "@/lib/timetable";

// The timetable as a picture: the preview of a shared link (1200×630) and a
// poster for a phone story (1080×1920, ?size=story). Drawn from the answers
// in the address; nothing is stored.

export const runtime = "nodejs";

const YELLOW = "#ffd43b";
const INK = "#14181b";
const LINE = "#c4421e";

const font = (name: string) => readFile(join(process.cwd(), "src/assets/fonts", `sofia-sans-condensed-${name}-normal.woff`));

const purposeNames = { study: "Study", work: "Work", family: "Family", business: "Business" } as const;

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const lang = params.get("lang");
  // The renderer does not shape Devanagari, so Hindi gets the English
  // picture. Chinese characters come from the renderer's own fallback font.
  const locale: Locale = isLocale(lang) && lang !== "hi" ? lang : "en";
  const catalog = catalogFor(locale);
  const t = (text: string) => translateText(catalog, text);
  const story = params.get("size") === "story";
  const answered = params.has("from") || params.has("to");
  const today = getAdmissionDate();
  const timetable = buildTimetable(parseTimetableQuery(params, today, { from: "ZZ", anyPassport: true }), today);

  const [latin5, latin8, cyrillic5, cyrillic8] = await Promise.all(
    ["latin-500", "latin-800", "cyrillic-500", "cyrillic-800"].map(font),
  );
  const [width, height] = story ? [1080, 1920] : [1200, 630];

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          // A story keeps its first and last tenth for the app's own buttons.
          padding: story ? "210px 72px 230px" : "46px 60px 40px",
          background: YELLOW,
          color: INK,
          fontFamily: "Sofia, SofiaCyrillic",
          fontWeight: 500,
        }}
      >
        {answered && timetable.kind !== "blocked" ? (
          <Sheet timetable={timetable} t={t} locale={locale} story={story} />
        ) : (
          <Cover t={t} story={story} />
        )}
        <div style={{ display: "flex", flexGrow: 1 }} />
        <Brand story={story} t={t} />
      </div>
    ),
    {
      width,
      height,
      fonts: [
        { name: "Sofia", data: latin5, weight: 500, style: "normal" },
        { name: "Sofia", data: latin8, weight: 800, style: "normal" },
        { name: "SofiaCyrillic", data: cyrillic5, weight: 500, style: "normal" },
        { name: "SofiaCyrillic", data: cyrillic8, weight: 800, style: "normal" },
      ],
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        ...(story ? { "Content-Disposition": 'inline; filename="docroute-timetable.png"' } : {}),
      },
    },
  );
}

type Translate = (text: string) => string;

function Cover({ t, story }: { t: Translate; story: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", fontSize: story ? 210 : 150, fontWeight: 800, lineHeight: 0.92, maxWidth: story ? 900 : 880 }}>
        {t("Move to Europe on time")}
      </div>
      <div style={{ display: "flex", width: "100%", height: 10, marginTop: story ? 60 : 34, background: INK }} />
      <div style={{ display: "flex", marginTop: 26, fontSize: story ? 58 : 42, lineHeight: 1.2, maxWidth: 1000 }}>
        {t("Passport, country, date: you get the day for every document.")}
      </div>
    </div>
  );
}

/** The steps that fit: the ones before the move, the move, one after. */
function pickStops(stops: readonly Stop[], room: number): Stop[] {
  const arrival = stops.findIndex((stop) => stop.kind === "arrival");
  if (arrival < 0) return stops.slice(0, room);
  const before = stops.slice(0, arrival);
  const after = stops.slice(arrival + 1).filter((stop) => stop.to);
  const tail = after.length && room > 5 ? 1 : 0;
  return [...before.slice(0, room - 1 - tail), stops[arrival], ...after.slice(0, tail)];
}

/** The largest size at which both names fit on one line, or, for long
 *  names, a size at which they wrap onto two. */
function titleSize(names: string, room: number, largest: number): number {
  // Average advance of the bold condensed letters; Chinese ones are square.
  const wide = [...names].reduce((sum, letter) => sum + (/[\u3000-\u9fff]/.test(letter) ? 1 : 0.44), 0);
  const oneLine = Math.floor(room / wide);
  return oneLine >= largest * 0.72 ? Math.min(largest, oneLine) : Math.round(largest * 0.9);
}

function Sheet({ timetable, t, locale, story }: { timetable: Timetable; t: Translate; locale: Locale; story: boolean }) {
  const { query } = timetable;
  const stops = pickStops(timetable.stops, story ? 9 : 5);
  const size = story
    ? // Fewer steps get taller rows, so the poster is always full.
      { title: 112, sub: 50, row: 56, date: 56, gap: Math.max(24, Math.min(54, Math.round((1050 / stops.length - 62) / 2))), when: 340 }
    : { title: 84, sub: 36, row: 38, date: 38, gap: 10, when: 290 };
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          // The arrow and its margins take 136 and 118 pixels.
          fontSize: titleSize(`${t(timetable.fromName)}${t(timetable.toName)}`, story ? 936 - 136 : 1080 - 118, size.title),
          fontWeight: 800,
          lineHeight: 1,
        }}
      >
        <span style={{ marginRight: 26 }}>{t(timetable.fromName)}</span>
        <svg width={story ? 84 : 66} height={story ? 50 : 40} viewBox="0 0 66 40" style={{ marginRight: 26 }}>
          <path d="M0 20H58M40 4L58 20L40 36" fill="none" stroke={LINE} strokeWidth="9" />
        </svg>
        <span>{t(timetable.toName)}</span>
      </div>
      <div style={{ display: "flex", marginTop: 10, fontSize: size.sub }}>
        {`${t(purposeNames[query.purpose])}, ${fullDay(query.on, locale)}`}
      </div>
      <div style={{ display: "flex", width: "100%", height: story ? 10 : 7, marginTop: story ? 34 : 18, background: INK }} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        {stops.map((stop) => {
          const date = stopDate(stop, locale);
          const arrival = stop.kind === "arrival";
          return (
            <div
              key={stop.id}
              style={{
                display: "flex",
                alignItems: "center",
                marginLeft: arrival ? (story ? -72 : -60) : 0,
                marginRight: arrival ? (story ? -72 : -60) : 0,
                padding: arrival ? `${size.gap}px ${story ? 72 : 60}px` : `${size.gap}px 0`,
                borderBottom: arrival ? "none" : "2px solid rgba(20,24,27,0.35)",
                background: arrival ? INK : "transparent",
                color: arrival ? YELLOW : INK,
              }}
            >
              <div style={{ display: "flex", width: size.when, flexShrink: 0, fontSize: size.date, fontWeight: 800, lineHeight: 1.05 }}>
                {date ? date.text : ""}
              </div>
              <div
                style={{
                  display: "flex",
                  width: story ? 30 : 22,
                  height: story ? 30 : 22,
                  marginRight: story ? 30 : 24,
                  flexShrink: 0,
                  borderRadius: 99,
                  border: `${story ? 8 : 6}px solid ${arrival ? YELLOW : LINE}`,
                }}
              />
              <div style={{ display: "flex", flex: 1, fontSize: size.row, fontWeight: arrival ? 800 : 500, lineHeight: 1.05 }}>
                {t(stop.title)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Brand({ story, t }: { story: boolean; t: Translate }) {
  const mark = story ? 92 : 56;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: story ? 48 : 34 }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <svg width={mark} height={mark} viewBox="0 0 100 100" style={{ marginRight: 16 }}>
          <path d={logoRingPath} fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
          <path d={logoEuropePath} fill={LINE} />
          <path d={logoSwooshPath} fill={LINE} />
          <path d={logoPlanePath} transform={logoPlaneTransform} fill={INK} />
        </svg>
        <span style={{ fontWeight: 800 }}>docroute.app</span>
      </div>
      <span>{t("Free, without an account")}</span>
    </div>
  );
}
