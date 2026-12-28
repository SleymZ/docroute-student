import Link from "next/link";
import type { ReactNode } from "react";

import { Header } from "./Header";
import styles from "./LegalPage.module.css";
import page from "./page/Page.module.css";
import { PageHead } from "./page/PageHead";

/** Frame for the "page not found" and "something went wrong" screens:
 *  the site header, a short message and ways back into the site. */
export function StatusPage({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <main>
      <Header />
      <PageHead unlit>
        <h1>{title}</h1>
        <div className={styles.summary}>{children}</div>
      </PageHead>
      <div className={`page-container ${page.page}`}>
        <nav className={styles.related} aria-label="Where to go next">
          {actions}
          <Link href="/">Home page</Link>
          <Link href="/explore">Explore universities</Link>
          <Link href="/countries">Countries</Link>
        </nav>
      </div>
    </main>
  );
}
