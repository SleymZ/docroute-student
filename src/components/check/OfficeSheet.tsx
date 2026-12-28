import { useState } from "react";
import { Check, Copy, Printer } from "lucide-react";

import { regionName } from "@/data/region-names";
import { useLocale } from "@/i18n/client";
import { applicationName, embassyLetter, officeCountry, officeDate, sheetRows, sheetWords } from "@/lib/office-sheet";
import type { FilingQuery, FolderCheck } from "@/lib/paper-check";

import styles from "./Check.module.css";

/** A page to print and lay on top of the papers: their names in the language
 *  of the office, with ours under them. */
export function OfficeSheet({ query, check, today }: { query: FilingQuery; check: FolderCheck; today: string }) {
  const locale = useLocale();
  const words = sheetWords[query.to];
  const slovak = query.to === "SK";
  const rows = sheetRows(check.results, query.to);
  const papers = check.results.map(({ paper }) => paper);
  const letter = embassyLetter(query, papers, today);
  const stamped = papers.some((paper) => paper.stamp);
  return (
    <section id="sheet" className={styles.office}>
      <div className={styles.officeHead} data-print-hide="">
        <h2>The list for the office</h2>
        <p>
          {slovak
            ? "Print it and lay it on top of your papers. Every paper is there under its Slovak name, the way the office looks for it."
            : "Print it and lay it on top of your papers. Every paper is there under its Czech name, the way the office looks for it."}
        </p>
        <button type="button" className="primary-button" onClick={() => window.print()}>
          <Printer size={18} aria-hidden="true" />
          Print the list
        </button>
      </div>
      <div className={styles.sheet} lang={words.lang}>
        <h3 translate="no">{words.title}</h3>
        <p translate="no">{applicationName(query)}</p>
        <dl translate="no">
          {[
            [words.name, null],
            [words.born, null],
            [words.passport, null],
            [words.citizenship, officeCountry(query.from, query.to)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <table>
          <thead translate="no">
            <tr>
              <th scope="col">{words.paper}</th>
              <th scope="col">{words.issued}</th>
              <th scope="col">{words.attached}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">
                  <span translate="no">{row.name}</span>
                  <small lang={locale}>
                    <span>{row.title}</span>
                    {row.country ? (
                      <>
                        : <span>{regionName(row.country)}</span>
                      </>
                    ) : null}
                  </small>
                </th>
                <td translate="no">{row.issued}</td>
                <td>
                  <i aria-hidden="true" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl translate="no">
          <div>
            <dt>{words.filed}</dt>
            <dd>{officeDate(query.on)}</dd>
          </div>
          <div>
            <dt>{words.signature}</dt>
            <dd />
          </div>
        </dl>
      </div>
      <Letter
        lang={words.lang}
        subject={letter.subject}
        text={letter.text}
        about={
          !slovak
            ? "It asks in Czech for an appointment, which stamp your papers need and how to pay. Send it before you order anything."
            : stamped
              ? "It asks in Slovak for an appointment, which stamp your papers need, who has to confirm the translation and how to pay. Send it before you order anything."
              : "It asks in Slovak for an appointment, who has to confirm the translation and how to pay. Send it before you order anything."
        }
      />
    </section>
  );
}

function Letter({ lang, subject, text, about }: { lang: string; subject: string; text: string; about: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${text}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 4000);
    } catch {
      // No access to the clipboard: the text is on the page to select.
    }
  }
  return (
    <div className={styles.letter} data-print-hide="">
      <h3>A letter to the embassy</h3>
      <p>{about}</p>
      <blockquote lang={lang} translate="no">
        <b>{subject}</b>
        {text.split("\n\n").map((part) => (
          <p key={part}>{part}</p>
        ))}
      </blockquote>
      <button type="button" className="secondary-button" onClick={copy}>
        {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
        <span aria-live="polite">{copied ? "Copied" : "Copy the letter"}</span>
      </button>
    </div>
  );
}
