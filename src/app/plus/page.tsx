import type { Metadata } from "next";
import Link from "next/link";
import { Check, Minus, Sparkles } from "lucide-react";

import { Header } from "@/components/Header";
import { PlusCheckout } from "@/components/PlusCheckout";
import { prepareServerLocale } from "@/i18n/server";
import { OPEN_BETA } from "@/lib/access";
import { pageMetadata } from "@/lib/page-metadata";
import { getPlusPrice, ordersUrl, whopConfig } from "@/lib/whop";
import storyStyles from "@/components/Stories.module.css";

import { PageHead } from "@/components/page/PageHead";

import styles from "./Plus.module.css";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata(
    OPEN_BETA
      ? {
          path: "/plus",
          title: "What is free",
          description: "Everything on DocRoute is free during the beta, and most of it works without an account.",
        }
      : {
          path: "/plus",
          title: "Plans",
          description: "What you can do on DocRoute without an account, with a free account and with Plus.",
        },
  );
}

type Cell = boolean | string;

// During the open beta: the two columns that differ.
const openRows: { label: string; guest: Cell; account: Cell }[] = [
  { label: "Your timetable with a date for every step", guest: true, account: true },
  { label: "Check of your papers for the day you apply", guest: true, account: true },
  { label: "Every step of every route, with its official page", guest: true, account: true },
  { label: "Application deadlines, universities and countries", guest: true, account: true },
  { label: "PDF, picture and calendar file of your route", guest: true, account: true },
  { label: "Country quiz", guest: true, account: "Your answers are kept" },
  { label: "Ticking steps off", guest: "On this device", account: "On every device" },
  { label: "Keeping a route in My route", guest: false, account: true },
  { label: "Writing your moving story", guest: false, account: true },
];

// The plans for the day Plus goes on sale (OPEN_BETA = false).
const rows: { label: string; guest: Cell; free: Cell; plus: Cell }[] = [
  { label: "Browse universities, Top 100 and the country map", guest: true, free: true, plus: true },
  { label: "Read moving stories", guest: true, free: true, plus: true },
  { label: "Build a route (study, work, family, business)", guest: false, free: true, plus: true },
  {
    label: "Steps in each stage",
    guest: false,
    free: "Key steps open, the rest locked",
    plus: "All open",
  },
  { label: "Your own move date and a date for every step", guest: false, free: false, plus: true },
  { label: "Check of your papers for the day you apply", guest: false, free: false, plus: true },
  { label: "Email reminders before deadlines", guest: false, free: false, plus: "Coming soon" },
  { label: "Route saved in My route", guest: false, free: false, plus: true },
  { label: "PDF and PNG of your route", guest: false, free: false, plus: true },
];

function Value({ value }: { value: Cell }) {
  if (value === true) return <Check size={17} aria-label="Yes" className={styles.yes} />;
  if (value === false) return <Minus size={17} aria-label="No" className={styles.no} />;
  return <span>{value}</span>;
}

// The price comes from Whop and is looked up again at most once an hour.
export const revalidate = 3600;

export default async function PlansPage() {
  await prepareServerLocale();
  return OPEN_BETA ? <OpenBeta /> : <Plans />;
}

function OpenBeta() {
  return (
    <main>
      <Header />
      <PageHead country="CH" thing="money">
        <h1>Everything is free during the beta</h1>
        <p>
          There is no paid plan now. An account is only for the things that have to be stored somewhere.
        </p>
      </PageHead>
      <div className={storyStyles.page}>
        <div className={styles.tableWrap}>
          <table className={styles.table} data-columns="2">
            <thead>
              <tr>
                <th scope="col">What you can do</th>
                <th scope="col">Without an account</th>
                <th scope="col">With a free account</th>
              </tr>
            </thead>
            <tbody>
              {openRows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td><Value value={row.guest} /></td>
                  <td><Value value={row.account} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.actions}>
          <Link href="/" className={storyStyles.primary}>
            Make my timetable
          </Link>
          <Link href="/auth?mode=signup&next=/" className={storyStyles.secondary}>
            Create a free account
          </Link>
        </div>
      </div>
    </main>
  );
}

async function Plans() {
  const config = whopConfig();
  const price = await getPlusPrice(config);
  return (
    <main>
      <Header />
      <PageHead country="CH" thing="money">
        <h1>
          Start free. Go further with <span>Plus.</span>
        </h1>
        <p>
          Browsing is open to everyone. Building a route needs a free account; Plus adds your dates, the full
          checklist, PDF and PNG, and saving.
        </p>
      </PageHead>
      <div className={storyStyles.page}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">What you get</th>
                <th scope="col">No account</th>
                <th scope="col">Free</th>
                <th scope="col" className={styles.plusHead}>
                  <Sparkles size={14} aria-hidden="true" /> Plus
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td><Value value={row.guest} /></td>
                  <td><Value value={row.free} /></td>
                  <td className={styles.plusCell}><Value value={row.plus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className={styles.note} id="get-plus">
          <h2>How to get Plus</h2>
          {config.checkoutEnabled ? (
            <>
              <p>
                Pay once a period through Whop and Plus opens on your account within a minute. Cancel any time; you
                keep Plus until the end of the period you paid for.
              </p>
              <PlusCheckout price={price} ordersUrl={ordersUrl(config)} />
            </>
          ) : (
            <>
              <p>
                Plus is not on sale yet: DocRoute is a free, non-commercial beta. During the beta, Plus is given to
                beta testers. Tell us what you would want from it in the{" "}
                <Link href="/feedback">feedback form</Link>.
              </p>
              <div className={styles.actions}>
                <Link href="/auth?mode=signup&next=/" className={storyStyles.primary}>
                  Create a free account
                </Link>
                <Link href="/explore" className={storyStyles.secondary}>
                  Browse universities
                </Link>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
