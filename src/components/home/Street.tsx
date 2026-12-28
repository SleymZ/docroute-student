import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";

import house from "@/components/house/House.module.css";
import { HouseWindow } from "@/components/house/HouseWindow";
import type { MovePurpose } from "@/data/move-purposes";
import { countryHref } from "@/lib/country-list";
import { coverageNames } from "@/lib/coverage";
import { flagSrc } from "@/lib/flags";
import { isLit, streetHouses, streetSquare, type StreetHouse } from "@/lib/street";

import { Sign } from "./Sign";
import styles from "./Street.module.css";

const purposeNames: Record<MovePurpose, string> = {
  study: "Study",
  work: "Work",
  family: "Family",
  business: "Business",
};

/** The person with the suitcase: width in metres, and how far from the
 *  middle of the picture they stand. */
const YOU = { width: 2.4, off: -0.55 };

export type Chosen = { to: string; purpose: MovePurpose };

/**
 * The first screen: a street where every house is a country and every window
 * a reason to move. A window is one click away from the plan. It is lit when
 * the papers and the steps behind it are checked (src/lib/coverage.ts), and
 * dark when we only have the official page.
 */
export function Street({
  chosen,
  answers,
}: {
  /** What the visitor has picked; null before the first click. */
  chosen: Chosen | null;
  /** Everything else they said (passport, their own date), kept in the links. */
  answers: Record<string, string>;
}) {
  const houses = streetHouses();
  const link = (to: string, purpose: MovePurpose) =>
    `/?${new URLSearchParams({ ...answers, to, for: purpose }).toString()}#plan`;
  const front = (item: StreetHouse) => <Front key={item.code} item={item} chosen={chosen} link={link} />;
  return (
    <section className={styles.place} aria-label="Choose a country and a reason to move">
      <div className={styles.street}>
        <ul className={styles.row}>{houses.slice(0, 4).map(front)}</ul>
        <ul className={styles.row}>
          {houses.slice(4).map(front)}
          <li className={styles.square} style={{ "--w": streetSquare.width } as CSSProperties}>
            <Picture name="square" width={streetSquare.width} />
            {helpLinks.map((item, at) => (
              <Link key={item.href} href={item.href} className={styles.board} style={box(streetSquare.boards[at])}>
                <span>{item.label}</span>
              </Link>
            ))}
          </li>
        </ul>
      </div>
      <div className={styles.kerb}>
        <ul className={styles.legend}>
          <li>
            <HouseWindow set="house" name="07" sizes="34px" className={styles.sample} />
            <span>Lit window: we have checked the papers and the steps</span>
          </li>
          <li>
            <HouseWindow set="closed" name="01" sizes="34px" className={styles.sample} />
            <span>Dark window: only the official page so far</span>
          </li>
        </ul>
        <p className={styles.help}>
          {helpLinks.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </p>
      </div>
    </section>
  );
}

/** For everyone whose house is not in this street. */
const helpLinks = [
  { href: "/match", label: "Find my country" },
  { href: "/countries", label: "All countries" },
];

const box = (at: { left: number; top: number; width: number; height: number }): CSSProperties => ({
  left: `${at.left}%`,
  top: `${at.top}%`,
  width: `${at.width}%`,
  height: `${at.height}%`,
});

function Front({
  item,
  chosen,
  link,
}: {
  item: StreetHouse;
  chosen: Chosen | null;
  link: (to: string, purpose: MovePurpose) => string;
}) {
  const here = chosen?.to === item.code;
  const code = item.code.toLowerCase();
  // The picture with most of the right windows, and pieces of the other one
  // over the rest: the light follows the data, whatever is checked next.
  const base = item.windows.some(isLit) ? "lit" : "dark";
  const shut = base === "lit" ? item.windows.filter((window) => !isLit(window)) : [];
  // Before the first click you stand at the left end of the street.
  const you = here || (!chosen && item.code === "SK");
  return (
    <li
      className={styles.front}
      style={{ "--w": item.width } as CSSProperties}
      data-house={item.code}
      data-chosen={here || undefined}
    >
      <Picture name={`${code}-${base}`} width={item.width} />
      {shut.map((window) => (
        <Picture
          key={window.purpose}
          name={`${code}-dark`}
          width={item.width}
          className={styles.shut}
          style={
            { "--l": `${window.left}%`, "--r": `${window.right}%`, "--t": `${window.top}%`, "--b": `${window.foot}%` } as CSSProperties
          }
        />
      ))}
      <h2 style={{ top: `${item.sign}%` }}>
        <Link href={countryHref(item.code)}>
          <Image src={flagSrc(item.code)} alt="" width={24} height={18} loading="eager" unoptimized />
          <span>{item.name}</span>
        </Link>
      </h2>
      <ul>
        {item.windows.map((window) => {
          const current = here && chosen.purpose === window.purpose;
          return (
            <li key={window.purpose} style={box({ left: window.left, top: window.top, width: window.right - window.left, height: window.foot - window.top })}>
              {/* Twenty-eight plans: count one only when it is opened. */}
              <Link href={link(item.code, window.purpose)} prefetch={false} aria-current={current ? "true" : undefined}>
                <Sign current={current}>
                  <span>{purposeNames[window.purpose]}</span>
                </Sign>
                <span className="sr-only">
                  <span>{item.name}</span>, <span>{coverageNames[window.level]}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {you ? (
        <Picture
          name="traveller"
          width={YOU.width}
          className={styles.you}
          style={
            {
              width: `${(YOU.width / item.width) * 100}%`,
              // In front of the door, or beside the first house.
              left: `${50 + (((here ? 0 : -1.55) - YOU.off - YOU.width / 2) / item.width) * 100}%`,
            } as CSSProperties
          }
        />
      ) : null}
    </li>
  );
}

/** One piece of the street by day and at night; CSS shows the one of the
 *  theme, and a lazy picture that is not displayed is never downloaded. */
function Picture({
  name,
  width,
  className,
  style,
}: {
  name: string;
  /** In metres: 100 px each, and 55 px in the small file (street.py, pack.mjs). */
  width: number;
  className?: string;
  style?: CSSProperties;
}) {
  const scale = name === "traveller" ? 160 : 100;
  const share = (row: number) => `${((width / row) * 100).toFixed(1)}vw`;
  // The rows of Street.module.css, in metres.
  const sizes = `(min-width: 1600px) ${share(40.6)}, (min-width: 1080px) ${share(35)}, (min-width: 620px) ${share(20.4)}, ${(width * 9.1).toFixed(1)}vw`;
  return (
    <span className={`${house.window} ${className ?? styles.picture}`} style={style} aria-hidden="true">
      {(["day", "night"] as const).map((light) => {
        const file = `/house/street-${light}-${name}`;
        return (
          // Cut to size by pack.mjs, like the windows (HouseWindow.tsx).
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={light}
            data-light={light}
            src={`${file}-s.webp`}
            srcSet={`${file}-s.webp ${Math.round(width * scale * 0.55)}w, ${file}.webp ${Math.round(width * scale)}w`}
            sizes={sizes}
            alt=""
            loading="lazy"
            decoding="async"
          />
        );
      })}
    </span>
  );
}
