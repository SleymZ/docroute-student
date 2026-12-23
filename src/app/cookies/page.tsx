import type { Metadata } from "next";
import Link from "next/link";

import { CookieSettings } from "@/components/CookieSettings";
import { LegalPage } from "@/components/LegalPage";
import { prepareServerLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/page-metadata";
import styles from "@/components/LegalPage.module.css";
import { browserStorageItems, contact, legalInfo } from "@/data/legal";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/cookies",
    title: "Cookie Policy",
    description:
      "DocRoute uses strictly necessary browser storage and anonymous visit statistics without cookies, which you can turn off. No advertising or tracking.",
  });
}

export default async function CookiesPage() {
  await prepareServerLocale();
  return (
    <LegalPage
      title="Cookies and browser storage"
      updated={legalInfo.cookiesUpdated}
      summary={
        <p>
          <strong>In short.</strong> DocRoute stores only what is strictly
          necessary for the site to work: staying signed in, your theme and
          your progress on this device. We also count visits with anonymous
          statistics that use no cookies and store nothing on your device;
          choose &ldquo;Necessary only&rdquo; to turn them off. There are no
          advertising or tracking cookies. You can change your choice below
          at any time.
        </p>
      }
    >
      <h2>1. What we store</h2>
      <p>
        Cookies and &ldquo;local storage&rdquo; are small pieces of data your
        browser keeps for a website. DocRoute uses the following, all
        first-party (set by DocRoute itself):
      </p>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Type</th>
              <th scope="col">Purpose</th>
              <th scope="col">How long</th>
            </tr>
          </thead>
          <tbody>
            {browserStorageItems.map((item) => (
              <tr key={item.name}>
                <td>
                  <code>{item.name}</code>
                </td>
                <td>{item.kind}</td>
                <td>{item.purpose}</td>
                <td>{item.duration}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>2. Your choice</h2>
      <p>
        Under the ePrivacy rules (in Slovakia § 109(8) of Act No. 452/2021
        Coll. on Electronic Communications), storing information on your
        device needs your consent unless it is strictly necessary for a
        service you asked for. Everything listed above is strictly necessary,
        so it is used whichever option you pick.
      </p>
      <p>
        We also use <strong>visit statistics</strong> (Vercel
        Web Analytics). They are on unless you choose{" "}
        <strong>Necessary only</strong> or your browser sends Global Privacy
        Control. They set no cookie and store nothing on your device; Vercel recognises a visit by a hash of the request that
        is discarded after 24 hours. For each page view it receives the page
        address <em>without</em> the part after &ldquo;?&rdquo; (where your
        route answers are; only campaign tags such as utm_source on links we
        publish ourselves are kept, so we can see which post a visit came
        from), the referring site, country or region, browser,
        operating system and device type, and shows us only totals. If you
        choose <strong>Necessary only</strong>, the statistics are not
        loaded, and switching to Necessary only stops them from sending
        anything further.
        You can change your choice here at any time:
      </p>
      <CookieSettings />

      <h2>3. Other websites</h2>
      <p>
        If you choose &ldquo;Continue with Google&rdquo;, the Google sign-in
        page sets its own cookies under Google&apos;s policies. Photos are
        loaded from Wikimedia (upload.wikimedia.org), which receives your IP
        address as described in the{" "}
        <Link href="/privacy">Privacy Policy</Link>. Official websites we
        link to have their own cookie rules.
      </p>

      <h2>4. How to remove them</h2>
      <p>
        Signing out removes the sign-in cookies. You can delete all cookies
        and site data for DocRoute in your browser settings at any time. The
        site still works afterwards; you will just need to sign in again, and
        progress saved only on this device will be lost.
      </p>

      <h2>5. Questions</h2>
      <p>
        Write to{" "}
        <a href={contact.href}>{contact.label}</a>
        .
      </p>
    </LegalPage>
  );
}
