"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";

import { CountryPicker, type CountryOption } from "@/components/CountryPicker";
import { DateInput } from "@/components/DateInput";
import { useLocale, useT } from "@/i18n/client";
import { flagSrc } from "@/lib/flags";
import type { MovePurpose } from "@/data/move-purposes";

import styles from "./Timetable.module.css";

export type PlannerAnswers = {
  from: string;
  to: string;
  purpose: MovePurpose;
  on: string;
  field: string | null;
};

export type PlannerDestination = { code: string; name: string; coverage: "dates" | "steps" | "links" };

const purposes: Array<{ id: MovePurpose; label: string }> = [
  { id: "study", label: "Study" },
  { id: "work", label: "Work" },
  { id: "family", label: "Family" },
  { id: "business", label: "Business" },
];

const coverageLabels = {
  dates: "With exact dates",
  steps: "With checked steps",
  links: "Official links only",
} as const;

/**
 * The form of the timetable, a white plate on the wall. Every answer goes
 * into the address and the server sends the new plan back, so a plan can be
 * shared, reloaded and opened without JavaScript (the form is a plain GET
 * form). The button leads down to the plan.
 */
export function TimetablePlanner({
  answers,
  dateChosen,
  minDate,
  passports,
  destinations,
  fields,
  between,
  children,
}: {
  answers: PlannerAnswers;
  /** The date is the person's own, not the one the form suggests. */
  dateChosen: boolean;
  minDate: string;
  passports: readonly CountryOption[];
  destinations: readonly PlannerDestination[];
  /** Fields of study with an open deadline in the chosen country. */
  fields: readonly string[];
  /** Floors of the house between the form and the plan. */
  between?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const t = useT();
  const id = useId();
  const [pending, startTransition] = useTransition();
  // What the person just picked, shown at once while the server answers.
  const [picked, setPicked] = useState<Partial<PlannerAnswers>>({});
  const [seen, setSeen] = useState(answers);
  if (seen !== answers) {
    setSeen(answers);
    setPicked({});
  }
  const shown = { ...answers, ...picked };

  function change(patch: Partial<PlannerAnswers>) {
    const next = { ...shown, ...patch };
    setPicked((current) => ({ ...current, ...patch }));
    const params = new URLSearchParams({ from: next.from, to: next.to, for: next.purpose });
    // A suggested date follows the country and the purpose; a chosen one stays.
    if (dateChosen || patch.on) params.set("on", next.on);
    if (next.purpose === "study" && next.field) params.set("field", next.field);
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  const collator = new Intl.Collator(locale);
  const groups = (["dates", "steps", "links"] as const).map((coverage) => ({
    coverage,
    items: destinations
      .filter((item) => item.coverage === coverage)
      .sort((a, b) => (coverage === "links" ? collator.compare(t(a.name), t(b.name)) : 0)),
  }));

  function showPlan() {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("plan")?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  }

  return (
    <>
      <div className={styles.stand}>
        <form
          className={`desk ${styles.form}`}
          action={`${pathname}#plan`}
          method="get"
          aria-label="Your move"
          onSubmit={(event) => {
            event.preventDefault();
            showPlan();
          }}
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
                onChange={(event) => change({ to: event.target.value, field: null })}
              >
                {groups.map((group) => (
                  <optgroup key={group.coverage} label={t(coverageLabels[group.coverage])}>
                    {group.items.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </span>
          </div>

          <fieldset className={styles.purposes}>
            <legend>What for</legend>
            <div>
              {purposes.map((purpose) => (
                <label key={purpose.id}>
                  <input
                    type="radio"
                    name="for"
                    value={purpose.id}
                    checked={shown.purpose === purpose.id}
                    onChange={() => change({ purpose: purpose.id, field: null })}
                  />
                  <span>{purpose.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className={styles.field}>
            <label htmlFor={`${id}-on`}>I want to be there on</label>
            <DateInput
              id={`${id}-on`}
              name="on"
              className={styles.date}
              value={shown.on}
              min={minDate}
              onCommit={(on) => {
                if (on && on > minDate) change({ on });
              }}
            />
          </div>

          {shown.purpose === "study" && fields.length > 1 ? (
            <div className={`${styles.field} ${styles.subject}`}>
              <label htmlFor={`${id}-field`}>Field of study</label>
              <span className={styles.select}>
                <select
                  id={`${id}-field`}
                  name="field"
                  value={shown.field ?? ""}
                  onChange={(event) => change({ field: event.target.value || null })}
                >
                  <option value="">Any field</option>
                  {fields.map((field) => (
                    <option key={field} value={field}>
                      {field}
                    </option>
                  ))}
                </select>
              </span>
            </div>
          ) : null}
          <button type="submit" className={`primary-button ${styles.submit}`}>
            Show my plan
          </button>
        </form>
      </div>
      {between}
      <div className={styles.result} id="plan" aria-busy={pending} data-pending={pending || undefined}>
        {children}
      </div>
    </>
  );
}
