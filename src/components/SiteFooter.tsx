import Link from "next/link";

import { legalPages } from "@/data/legal";

import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeToggle } from "./ThemeToggle";
import { TranslationNotice } from "./TranslationNotice";
import styles from "./SiteFooter.module.css";

const plan = [
  { label: "My timetable", href: "/" },
  { label: "Check my papers", href: "/check" },
  { label: "Application deadlines", href: "/deadlines" },
  { label: "Find my country", href: "/match" },
  { label: "Countries", href: "/countries" },
  { label: "Universities", href: "/explore" },
  { label: "Top 100 universities", href: "/explore/top" },
];

const about = [
  { label: "How it works", href: "/how-it-works" },
  { label: "What is free", href: "/plus" },
  { label: "Moving stories", href: "/stories" },
  { label: "Feedback", href: "/feedback" },
  { label: "Contact", href: "/contact" },
];

export function SiteFooter() {
  return (
    <footer className={styles.footer} data-print-hide="">
      <div className={styles.inner}>
        <div className={styles.about}>
          <p className={styles.notice}>
            DocRoute is a free information and planning tool, not legal advice. Universities and authorities make every
            decision; check each rule on its official source.
          </p>
          <TranslationNotice />
          <div className={styles.controls}>
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <nav className={styles.links} aria-label="Plan your move">
          <h2>Plan</h2>
          {plan.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <nav className={styles.links} aria-label="About DocRoute">
          <h2>DocRoute</h2>
          {about.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <nav className={styles.links} aria-label="Legal">
          <h2>Legal</h2>
          {legalPages.map((page) => (
            <Link key={page.href} href={page.href}>
              {page.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
