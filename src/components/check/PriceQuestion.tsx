import { useState } from "react";
import { usePathname } from "next/navigation";

import { useLocale } from "@/i18n/client";
import { LOCALE_TAGS } from "@/i18n/config";
import { buildFeedbackInsert } from "@/lib/feedback";
import type { FilingQuery } from "@/lib/paper-check";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

import styles from "./Check.module.css";

const prices = [0, 9, 19, 39] as const;

/** Asked only after somebody has used the check. The answer is one line in
 *  the anonymous feedback table: a price and the case, nothing personal. */
export function PriceQuestion({ query }: { query: Pick<FilingQuery, "to" | "purpose"> }) {
  const pathname = usePathname() ?? "/check";
  const euros = new Intl.NumberFormat(LOCALE_TAGS[useLocale()], { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  async function answer(price: (typeof prices)[number]) {
    const row = buildFeedbackInsert({ pathname, message: `Paper check, worth: ${price} EUR (${query.to} ${query.purpose})` });
    if (!row) return;
    setState("sending");
    const { error } = isSupabaseConfigured() ? await createSupabaseBrowserClient().from("feedback").insert(row) : { error: true };
    setState(error ? "failed" : "sent");
  }

  return (
    <section className={styles.price} aria-labelledby="price-title" data-print-hide="">
      <div>
        <h2 id="price-title">What is this check worth to you?</h2>
        <p>It is free during the beta. Your answer is anonymous and helps us decide what it should cost later.</p>
      </div>
      <div aria-live="polite">
        {state === "sent" ? (
          <p>Thank you. Every answer is read.</p>
        ) : (
          <>
            <div className={styles.prices}>
              {prices.map((price) => (
                <button key={price} type="button" className="secondary-button" disabled={state === "sending"} onClick={() => answer(price)}>
                  {price ? <span translate="no">{euros.format(price)}</span> : "I would not pay"}
                </button>
              ))}
            </div>
            {state === "failed" ? <p>Something went wrong. Please try again in a minute.</p> : null}
          </>
        )}
      </div>
    </section>
  );
}
