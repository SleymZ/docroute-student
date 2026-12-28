/** @jsxImportSource react */
// Plain React here: the site's own JSX runtime (@/i18n) wraps text in a
// client component, which the image renderer cannot draw.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

import { logoEuropePath, logoPlanePath, logoPlaneTransform, logoRingPath, logoSwooshPath } from "@/components/Logo";
import { isLocale, type Locale } from "@/i18n/config";
import { catalogFor } from "@/i18n/server";
import { translateText } from "@/i18n/translate";
import { getAdmissionDate } from "@/lib/admission-date";
import { pigmentOf, sillThing } from "@/lib/house";
import { lineWidth } from "@/lib/line-width";
import { STREET_HEIGHT, streetHouses } from "@/lib/street";
import { fullDay, stopDate } from "@/lib/timetable-format";
import { buildTimetable, parseTimetableQuery, type Stop, type Timetable } from "@/lib/timetable";

// The site as a picture: the preview of a shared link (1200×630) and a
// poster for a phone story (1080×1920, ?size=story). With answers it is the
// visitor's wall, one window for every paper; without them the street of the
// home page. Nothing is stored. The wall is plain paint: plaster would make
// the file too heavy for some messengers.

export const runtime = "nodejs";

const INK = "#17213a";
/** Letters on dark timber and brick (Street.module.css). */
const LIGHT = "#fff4e2";
const SKY = "linear-gradient(#bdd4e4, #e3ecf0 62%)";
const ENAMEL = "#153e9e";
const CORAL = "#d4502f";
/** Height of a window for its width; the balcony is wider than tall. */
const TALL = 619 / 420;
const BALCONY = 914 / 1240;

const file = (...path: string[]) => readFile(join(process.cwd(), "src/assets", ...path));
const font = (name: string) => file("fonts", `commissioner-${name}.woff`);
const picture = async (name: string) => `data:image/png;base64,${(await file("share", `${name}.png`)).toString("base64")}`;

const purposeNames = { study: "Study", work: "Work", family: "Family", business: "Business" } as const;

type Translate = (text: string) => string;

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

  const wall = answered && timetable.kind !== "blocked";
  const scene = wall ? await floor({ timetable, t, locale, story }) : <Cover t={t} story={story} />;
  const street = wall ? null : await picture(story ? "street-near" : "street");
  const [latin6, latin8, cyrillic6, cyrillic8] = await Promise.all(
    ["latin-600", "latin-800", "cyrillic-600", "cyrillic-800"].map(font),
  );
  const [width, height] = story ? [1080, 1920] : [1200, 630];

  return new ImageResponse(
    (
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          // A story keeps its first and last tenth for the app's own buttons.
          padding: story ? "226px 60px 226px" : "30px 52px 26px",
          background: wall ? pigmentOf(timetable.query.to)[0] : SKY,
          color: INK,
          fontFamily: "Commissioner, CommissionerCyrillic",
          fontWeight: 600,
        }}
      >
        <Brand story={story} t={t} />
        {scene}
        {/* Straight on the picture: a part inside another part would start
            where that one starts, not at the edge. */}
        {street ? <Street src={street} story={story} t={t} /> : null}
      </div>
    ),
    {
      width,
      height,
      fonts: [
        { name: "Commissioner", data: latin6 as Buffer, weight: 600, style: "normal" },
        { name: "Commissioner", data: latin8 as Buffer, weight: 800, style: "normal" },
        { name: "CommissionerCyrillic", data: cyrillic6 as Buffer, weight: 600, style: "normal" },
        { name: "CommissionerCyrillic", data: cyrillic8 as Buffer, weight: 800, style: "normal" },
      ],
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        ...(story ? { "Content-Disposition": 'inline; filename="docroute-timetable.png"' } : {}),
      },
    },
  );
}

/* --------------------------------------------- the street of the home page */

function Cover({ t, story }: { t: Translate; story: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: story ? 60 : 10 }}>
      <Lettering text={t("Find your window to Europe")} room={story ? 960 : 1096} largest={story ? 150 : 72} lines={story ? 3 : 1} />
      {story ? (
        <div style={{ display: "flex", marginTop: 30, fontSize: 44, lineHeight: 1.3 }}>
          {t("Passport, country, date: you get the day for every document.")}
        </div>
      ) : null}
    </div>
  );
}

function Street({ src, story, t }: { src: string; story: boolean; t: Translate }) {
  const houses = streetHouses().slice(0, story ? 4 : 7);
  const wide = story ? 1080 : 1200;
  const metre = wide / houses.reduce((sum, item) => sum + item.width, 0);
  const tall = Math.round(STREET_HEIGHT * metre);
  // On the wide picture the road is cut off: the roofs stay clear of the words.
  const top = story ? 1920 - tall : 630 - Math.round(tall * 0.945);
  return (
    <div style={{ position: "absolute", top, left: 0, display: "flex", width: wide, height: tall }}>
      <Pane src={src} width={wide} height={tall} />
      {houses.map((item, index) => (
        <div
          key={item.code}
          style={{
            position: "absolute",
            top: (tall * item.sign) / 100 - metre * 0.42,
            left: houses.slice(0, index).reduce((sum, { width }) => sum + width, 0) * metre,
            display: "flex",
            justifyContent: "center",
            width: item.width * metre,
            color: item.code === "CH" || item.code === "NL" ? LIGHT : INK,
            fontSize: metre * 0.62,
            fontWeight: 800,
            letterSpacing: "-0.01em",
          }}
        >
          {t(item.name)}
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------- the wall of one's own plan */

/** The steps that fit: the ones before the move, the move, and as many after
 *  it as there are free places in the last row. */
function pickStops(stops: readonly Stop[], room: number): Stop[] {
  const arrival = stops.findIndex((stop) => stop.kind === "arrival");
  if (arrival < 0) return stops.slice(0, room);
  const before = stops.slice(0, arrival).slice(0, room - 1);
  const after = stops.slice(arrival + 1).filter((stop) => stop.to);
  return [...before, stops[arrival], ...after.slice(0, room - 1 - before.length)];
}

async function floor({ timetable, t, locale, story }: { timetable: Timetable; t: Translate; locale: Locale; story: boolean }) {
  const { query } = timetable;
  // Two rows of three on a poster, three when there is much to do.
  const early = timetable.stops.findIndex((stop) => stop.kind === "arrival");
  const stops = pickStops(timetable.stops, story && early > 5 ? 9 : 6);
  const pictures = await Promise.all(stops.map((stop) => picture(stop.kind === "arrival" ? "arrive" : `step-${sillThing(stop)}`)));
  const crowded = story ? stops.length > 6 : stops.length > 5;
  const wide = story ? (crowded ? 196 : 268) : crowded ? 140 : 156;
  const tall = Math.round(wide * TALL);
  const cell = story ? 304 : crowded ? 164 : 196;
  const balcony = story ? 304 : crowded ? 236 : 280;
  const names = `${t(timetable.fromName)} – ${t(timetable.toName)}`;
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: story ? 56 : 24 }}>
      <Lettering text={names} room={story ? 960 : 1096} largest={story ? 120 : 98} lines={story ? 2 : 1} />
      <div style={{ display: "flex", marginTop: story ? 16 : 4, fontSize: story ? 44 : 31, lineHeight: 1.25 }}>
        {`${t(purposeNames[query.purpose])}, ${fullDay(query.on, locale)}`}
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: story ? "wrap" : "nowrap",
          columnGap: story ? 24 : 8,
          rowGap: crowded ? 28 : 60,
          marginTop: story ? 52 : 26,
        }}
      >
        {stops.map((stop, index) => {
          const date = stopDate(stop, locale);
          const arrival = stop.kind === "arrival";
          return (
            <div
              key={stop.id}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", width: arrival ? balcony : cell }}
            >
              <div style={{ display: "flex", alignItems: "flex-end", height: tall }}>
                <Pane
                  src={pictures[index]}
                  width={arrival ? balcony : wide}
                  height={Math.round(arrival ? balcony * BALCONY : wide * TALL)}
                />
              </div>
              {date ? (
                <Plate size={story ? 30 : crowded ? 17.5 : 20.5} lift={story ? 20 : 13}>
                  {date.text}
                </Plate>
              ) : null}
              <div
                style={{
                  display: "block",
                  lineClamp: 3,
                  marginTop: story ? 10 : 7,
                  fontSize: story ? 27 : crowded ? 18.5 : 20.5,
                  lineHeight: 1.18,
                  textAlign: "center",
                }}
              >
                {t(stop.title)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- pieces */

/** Letters painted on the wall, as large as the given number of lines allows. */
function Lettering({ text, room, largest, lines }: { text: string; room: number; largest: number; lines: number }) {
  // A line never fills up to the last letter, except when it is the only one.
  const size = Math.floor(Math.min(largest, (room * (lines > 1 ? lines * 0.8 : 0.95)) / lineWidth(text)));
  return (
    <div style={{ display: "flex", maxWidth: room, fontSize: size, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.02, ...(lines === 1 ? { whiteSpace: "nowrap" as const } : {}) }}>
      {text}
    </div>
  );
}

function Pane({ src, width, height }: { src: string; width: number; height: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- drawn into a picture on the server
  return <img src={src} width={width} height={height} alt="" />;
}

/** An enamel plate with a white line, like a house number. */
function Plate({ children, size, lift }: { children: ReactNode; size: number; lift: number }) {
  return (
    <div style={{ display: "flex", marginTop: -lift, padding: 3, borderRadius: 9, background: ENAMEL }}>
      <div
        style={{
          display: "flex",
          padding: "2px 12px 4px",
          border: "2px solid #ffffff",
          borderRadius: 6,
          color: "#ffffff",
          fontSize: size,
          fontWeight: 800,
          lineHeight: 1.15,
          whiteSpace: "nowrap",
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** The first line, like the header of the site. */
function Brand({ story, t }: { story: boolean; t: Translate }) {
  const mark = story ? 76 : 46;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: story ? 38 : 25 }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <svg width={mark} height={mark} viewBox="0 0 100 100" style={{ marginRight: story ? 18 : 11 }}>
          <path d={logoRingPath} fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
          <path d={logoEuropePath} fill={CORAL} />
          <path d={logoSwooshPath} fill={CORAL} />
          <path d={logoPlanePath} transform={logoPlaneTransform} fill={INK} />
        </svg>
        <span style={{ fontWeight: 800 }}>docroute.app</span>
      </div>
      <span>{t("Free, without an account")}</span>
    </div>
  );
}
