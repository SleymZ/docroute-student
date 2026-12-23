import Link from "next/link";
import type { ReactNode } from "react";

import page from "./Page.module.css";

/** A page that needs an answer first: what is missing, and the way there. */
export function EmptyPage({
  title,
  text,
  href,
  action,
}: {
  title: string;
  text: ReactNode;
  href: string;
  action: string;
}) {
  return (
    <div className={`page-container ${page.page}`}>
      <header className={page.head}>
        <h1>{title}</h1>
        <p className={page.lead}>{text}</p>
      </header>
      <Link href={href} className={`primary-button ${page.action}`}>
        {action}
      </Link>
    </div>
  );
}
