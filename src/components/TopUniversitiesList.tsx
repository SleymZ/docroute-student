"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";

import house from "@/components/house/House.module.css";
import type { Locale } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";
import { flagSrc } from "@/lib/flags";
import { formatPlanDate } from "@/lib/residence/deadlines";

import { TopUniversityFacts, TopUniversitySources } from "@/components/TopUniversityFacts";
import type { resolveTopAdmissions } from "@/lib/top-universities";
import type {
  TopComputerScience,
  TopFieldRequirements,
  TopUniversity,
} from "@/types/top-universities";

import styles from "@/app/explore/top/TopUniversities.module.css";

type Entry = {
  university: TopUniversity;
  admissions: ReturnType<typeof resolveTopAdmissions>;
  computerScience?: TopComputerScience;
  fields?: TopFieldRequirements;
};

// Formatted by hand so the server and the browser always print the same.
const thousands: Record<Locale, string> = { en: ",", ru: "\u00a0", es: ".", zh: ",", hi: "," };

function groupThousands(value: number, locale: Locale) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, thousands[locale]);
}

const INTAKE = "2027/28";

/** The last day of this intake while it can still be met, for the order. */
function openUntil({ admissions }: Entry, today: string) {
  const applyBy = admissions.applyBy;
  return applyBy && applyBy.cycle === INTAKE && applyBy.date >= today ? applyBy.date : null;
}

/** What an applicant looks for first: the last day to apply. */
function LastDay({ entry, today }: { entry: Entry; today: string }) {
  const applyBy = entry.admissions.applyBy;
  if (!applyBy) return <small>Differs by programme</small>;
  if (openUntil(entry, today)) return <strong className={house.plate}>{formatPlanDate(applyBy.date)}</strong>;
  return (
    <>
      <span>{formatPlanDate(applyBy.date)}</span>
      <small>{applyBy.cycle === INTAKE ? "Closed" : "Last year"}</small>
    </>
  );
}

function normalise(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function TopUniversitiesList({
  entries,
  countries,
  asOf,
}: {
  entries: Entry[];
  countries: string[];
  /** The day on the server; the browser puts its own in its place. */
  asOf: string;
}) {
  const locale = useLocale();
  const [today, setToday] = useState(asOf);
  const [order, setOrder] = useState<"rank" | "day">("rank");
  const [query, setQuery] = useState("");
  const translate = useT();
  const [country, setCountry] = useState("");
  const [englishCs, setEnglishCs] = useState(false);

  useEffect(() => {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToday(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
  }, []);

  // A link such as /explore/top#rank-2 opens that university's card.
  useEffect(() => {
    const match = /^#rank-(\d+)$/.exec(window.location.hash);
    if (!match) return;
    const card = document.querySelector<HTMLDetailsElement>(
      `#rank-${match[1]} details`,
    );
    if (card) {
      card.open = true;
      card.scrollIntoView({ block: "start" });
    }
  }, []);

  const visible = useMemo(() => {
    const needle = normalise(query.trim());
    const found = entries.filter(
      ({ university, computerScience }) =>
        (!country || university.country === country) &&
        (!englishCs || computerScience?.language === "English" || Boolean(computerScience?.note?.includes("English-taught track"))) &&
        (!needle ||
          normalise(`${university.name} ${university.country} ${translate(university.country)}`).includes(needle)),
    );
    if (order === "rank") return found;
    // Without an open day at the end, by rank.
    const day = (entry: Entry) => openUntil(entry, today) ?? "9999";
    return [...found].sort((x, y) => day(x).localeCompare(day(y)) || x.university.rank - y.university.rank);
  }, [entries, query, country, englishCs, translate, order, today]);

  return (
    <section className={styles.listSection} aria-label="Top 100 universities">
      <div className={styles.filters}>
        <label className={styles.search}>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search university or country"
            aria-label="Search university or country"
          />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery("")}>
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </label>

        <label className={styles.select}>
          <span>Country</span>
          <select value={country} onChange={(event) => setCountry(event.target.value)}>
            <option value="">All countries</option>
            {countries.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={englishCs}
            onChange={(event) => setEnglishCs(event.target.checked)}
          />
          Computer science in English
        </label>

        <label className={styles.select}>
          <span>Order</span>
          <select value={order} onChange={(event) => setOrder(event.target.value as "rank" | "day")}>
            <option value="rank">By rank</option>
            <option value="day">By last day to apply</option>
          </select>
        </label>

        <p className={styles.count} aria-live="polite">
          {visible.length} / {entries.length}
        </p>
      </div>

      {visible.length === 0 ? (
        <p className={styles.empty}>No university matches this search.</p>
      ) : (
        <>
          <p className={styles.columns} aria-hidden="true">
            <span>Rank</span>
            <span>University</span>
            <span>Apply by</span>
          </p>
          <ol className={styles.list}>
            {visible.map((entry) => {
              const { university, admissions, computerScience, fields } = entry;
              return (
                <li key={university.rank} id={`rank-${university.rank}`} className={styles.item}>
                  <details>
                    <summary className={styles.summary}>
                      <span className={styles.rank}>{university.rank}</span>
                      <span className={styles.name}>
                        <strong>{university.name}</strong>
                        <span>
                          <Image src={flagSrc(university.countryCode)} alt="" width={20} height={15} unoptimized />
                          <span>{university.country}</span>
                        </span>
                      </span>
                      <span className={styles.when}>
                        <span className={styles.by}>Apply by</span>
                        <LastDay entry={entry} today={today} />
                      </span>
                      <ChevronDown size={20} aria-hidden="true" />
                    </summary>

                    <div className={styles.body}>
                      <TopUniversityFacts admissions={admissions} computerScience={computerScience} fields={fields} />

                      <div className={styles.links}>
                        <a href={university.website} target="_blank" rel="noreferrer">
                          Official website
                        </a>
                        {university.catalogId && (
                          <Link href={`/universities/${university.catalogId}`}>DocRoute page</Link>
                        )}
                      </div>

                      <TopUniversitySources sources={admissions.sources} />
                      <p className={styles.note}>
                        <span>Papers among the 10% most cited in their field:</span>{" "}
                        <b translate="no">{groupThousands(university.leiden.topTenPublications, locale)}</b>
                      </p>
                    </div>
                  </details>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
