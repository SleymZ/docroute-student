import Link from "next/link";
import type { ReactNode } from "react";

import { PageHead } from "./PageHead";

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
    <PageHead unlit>
      <h1>{title}</h1>
      <p>{text}</p>
      <Link href={href} className="primary-button">
        {action}
      </Link>
    </PageHead>
  );
}
