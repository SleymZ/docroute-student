"use client";

import { useId, useTransition } from "react";
import { useRouter } from "next/navigation";

import { CountryPicker, type CountryOption } from "@/components/CountryPicker";
import { DateInput } from "@/components/DateInput";

import styles from "./Timetable.module.css";

/** Passport and date on a plan page. The passport is part of the address
 *  (/move/slovakia/study/kazakhstan), the date a parameter. */
export function PlanControls({
  passports,
  paths,
  from,
  on,
  minDate,
  field,
}: {
  passports: readonly CountryOption[];
  /** The address of this plan for each passport. */
  paths: Readonly<Record<string, string>>;
  from: string | null;
  on: string;
  minDate: string;
  field: string | null;
}) {
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();

  function open(passport: string | null, date: string) {
    const params = new URLSearchParams({ on: date });
    if (field) params.set("field", field);
    const path = paths[passport ?? ""] ?? window.location.pathname;
    startTransition(() => router.push(`${path}?${params.toString()}`, { scroll: false }));
  }

  return (
    <div className={`desk ${styles.controls}`} aria-busy={pending}>
      <CountryPicker
        label="Your passport"
        value={from ?? ""}
        options={passports}
        placeholder="Choose a country"
        onChange={(code) => open(code, on)}
      />
      <div className={styles.field}>
        <label htmlFor={`${id}-on`}>I want to be there on</label>
        <DateInput
          id={`${id}-on`}
          className={styles.date}
          value={on}
          min={minDate}
          onCommit={(date) => {
            if (date && date > minDate) open(from, date);
          }}
        />
      </div>
    </div>
  );
}
