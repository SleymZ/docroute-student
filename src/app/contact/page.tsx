import type { Metadata } from "next";


import { LegalPage } from "@/components/LegalPage";
import { contact, socialLinks } from "@/data/legal";

import { prepareServerLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/page-metadata";
import styles from "./Contact.module.css";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/contact",
    title: "Contact",
    description:
      "Write to DocRoute by email, or find us on Instagram and TikTok.",
  });
}

// Owner request 2026-11-18: one place with the email (first) and the
// Instagram and TikTok accounts. The operator is not named.
export default async function ContactPage() {
  await prepareServerLocale();
  return (
    <LegalPage
      title="Contact DocRoute"
      country="IT"
      thing="online"
      summary={
        <p>
          Questions about a route, a rule that looks wrong, or an idea for the site: email is the best way to reach
          us. We usually answer within a few days.
        </p>
      }
    >
      <ul className={styles.list}>
        <li>
          <a href={contact.href}>
            <span>Email</span>
            <strong translate="no">{contact.label}</strong>
          </a>
        </li>
        {socialLinks.map(({ network, handle, href }) => (
          <li key={network}>
            <a href={href} target="_blank" rel="noopener noreferrer">
              <span translate="no">{network}</span>
              <strong translate="no">{handle}</strong>
            </a>
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        DocRoute is not legal advice and cannot file anything for you. For a decision on your case, contact the
        university or the authority named in your route.
      </p>
    </LegalPage>
  );
}
