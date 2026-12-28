"use client";

import { useId, useState, useTransition } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";

import { CountryPicker, type CountryOption } from "@/components/CountryPicker";
import { DateInput } from "@/components/DateInput";
import styles from "@/components/timetable/Timetable.module.css";
import { filingCountries } from "@/data/filing-papers";
import { movePurposes } from "@/data/move-purposes";
import { regionName } from "@/data/region-names";
import { flagSrc } from "@/lib/flags";
import { filingParams, whoLabel, whoMayApply, type FilingQuery } from "@/lib/paper-check";

/**
 * Whose papers, for which office and which day. Like the form of the plan,
 * every answer goes into the address and the server sends the new list back.
 */
export function CheckForm({
  query,
  dateChosen,
  today,
  passports,
}: {
  query: FilingQuery;
  /** The day is the person's own, not the one the form suggests. */
  dateChosen: boolean;
  today: string;
  passports: readonly CountryOption[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const [pending, startTransition] = useTransition();
  // What the person just picked, shown at once while the server answers.
  const [picked, setPicked] = useState<Partial<FilingQuery>>({});
  const [seen, setSeen] = useState(query);
  if (seen !== query) {
    setSeen(query);
    setPicked({});
  }
  const shown = { ...query, ...picked };
  const choices = whoMayApply(shown.to, shown.purpose);

  function change(patch: Partial<FilingQuery>) {
    const next = { ...shown, ...patch };
    const [first, ...others] = whoMayApply(next.to, next.purpose);
    if (next.who !== first && !others.includes(next.who)) next.who = first;
    setPicked(next);
    const params = filingParams(next);
    // A suggested day follows the country and the purpose; a chosen one stays.
    if (!dateChosen && !patch.on) params.delete("on");
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  return (
    <div className={styles.stand} aria-busy={pending}>
      <form
        className={`desk ${styles.form}`}
        action={pathname}
        method="get"
        aria-label="Your application"
        // Every change is already in the list.
        onSubmit={(event) => event.preventDefault()}
      >
        <div className={styles.passport}>
          <CountryPicker
            label="Your passport"
            value={shown.from}
            options={passports}
            placeholder="Choose a country"
            onChange={(from) => change({ from })}
          />
          {/* The picker needs scripts. The first "from" counts, so without
              them this list decides. */}
          <noscript>
            <select name="from" aria-label="Your passport" defaultValue={shown.from}>
              {passports.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.name}
                </option>
              ))}
            </select>
          </noscript>
          <input type="hidden" name="from" value={shown.from} />
        </div>

        <div className={styles.field}>
          <label htmlFor={`${id}-to`}>Moving to</label>
          <span className={styles.select}>
            <Image src={flagSrc(shown.to)} alt="" width={24} height={18} loading="eager" unoptimized />
            <select
              id={`${id}-to`}
              name="to"
              value={shown.to}
              onChange={(event) => change({ to: event.target.value as FilingQuery["to"] })}
            >
              {filingCountries.map((code) => (
                <option key={code} value={code}>
                  {regionName(code)}
                </option>
              ))}
            </select>
          </span>
        </div>

        <fieldset className={styles.purposes}>
          <legend>What for</legend>
          <div>
            {movePurposes.map((purpose) => (
              <label key={purpose.id}>
                <input
                  type="radio"
                  name="for"
                  value={purpose.id}
                  checked={shown.purpose === purpose.id}
                  onChange={() => change({ purpose: purpose.id })}
                />
                <span>{purpose.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {choices.length > 1 ? (
          <div className={`${styles.field} ${styles.who}`}>
            <label htmlFor={`${id}-who`}>Who applies</label>
            <span className={styles.select}>
              <select
                id={`${id}-who`}
                name="who"
                value={shown.who}
                onChange={(event) => change({ who: event.target.value as FilingQuery["who"] })}
              >
                {choices.map((who) => (
                  <option key={who} value={who}>
                    {whoLabel(who, shown.to)}
                  </option>
                ))}
              </select>
            </span>
          </div>
        ) : null}

        <div className={`${styles.field} ${styles.day}`}>
          <label htmlFor={`${id}-on`}>The day you apply</label>
          <DateInput
            id={`${id}-on`}
            name="on"
            className={styles.date}
            value={shown.on}
            min={today}
            onCommit={(on) => {
              if (on && on >= today) change({ on });
            }}
          />
        </div>

        <noscript>
          <button type="submit" className={`primary-button ${styles.submit}`}>
            Show my papers
          </button>
        </noscript>
      </form>
    </div>
  );
}
