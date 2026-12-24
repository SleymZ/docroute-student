import Link from "next/link";
import type { ReactNode } from "react";

import { legalPages } from "@/data/legal";
import type { SillThing } from "@/lib/house";
import { formatPlanDate } from "@/lib/residence/deadlines";

import { Header } from "./Header";
import styles from "./LegalPage.module.css";
import page from "./page/Page.module.css";
import { PageHead } from "./page/PageHead";

type LegalPageProps = {
  title: string;
  /** Omitted for pages that are not legal documents (e.g. feedback). */
  updated?: string;
  /** What stands in the window beside the heading. */
  thing?: SillThing;
  country?: string;
  summary: ReactNode;
  children: ReactNode;
};

/** Shared frame for the Terms of Use, Privacy Policy and Cookie Policy. */
export function LegalPage({
  title,
  updated,
  thing = "contract",
  country,
  summary,
  children,
}: LegalPageProps) {
  return (
    <main>
      <Header />
      <PageHead thing={thing} country={country} headingFirst={Boolean(updated)}>
        <h1>{title}</h1>
        {updated && (
          <p className={styles.updated}>
            Last updated {formatPlanDate(updated)}
          </p>
        )}
        <div className={styles.summary}>{summary}</div>
        {updated && (
          <nav className={styles.related} aria-label="Legal documents">
            {legalPages.map((item) => (
              <Link key={item.href} href={item.href}>
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </PageHead>

      <div className={`page-container ${page.page}`}>
        <article className={styles.body}>{children}</article>
      </div>
    </main>
  );
}
