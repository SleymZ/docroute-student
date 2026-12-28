import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/LegalPage";
import { prepareServerLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/page-metadata";
import styles from "@/components/LegalPage.module.css";
import { WaitlistLeave } from "@/components/WaitlistLeave";
import { contact, legalInfo } from "@/data/legal";
import { FEEDBACK_KEEP_MONTHS } from "@/lib/feedback";
import { WAITLIST_MAX_MONTHS } from "@/lib/waitlist";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/privacy",
    title: "Privacy Policy",
    description:
      "What personal data DocRoute processes, why, who helps us run the service, how long data is kept and how to download or delete it.",
  });
}

const dataRows = [
  {
    what: "Account: email address and password (stored only as a hash by our authentication provider). If you sign in with Google: your Google email, name and profile picture link sent by Google.",
    why: "To create your account, let you sign in and send emails about your account: one welcome email after you sign up, and the emails you ask for (confirming your address, resetting your password).",
    basis: "Contract — providing the service you asked for (GDPR Art. 6(1)(b)).",
    kept: "Until you delete your account.",
  },
  {
    what: "Applicant profile you choose to save: destination, field, degree and intake; citizenship; country of your school; current residence status; education status; grade scale and average; languages and certificate levels; exemption evidence you select. No documents are uploaded.",
    why: "To compare your profile with published admission and residence rules and build your route.",
    basis: "Contract (Art. 6(1)(b)).",
    kept: "Until you change it or delete your account.",
  },
  {
    what: "Move profile (country match) you choose to save: what you are moving for (study, work, family or business); citizenship; the country you live in and whether you have a residence permit there; your highest education; the languages you speak and how well; the details you choose for your purpose (study field and language, the country of a job offer, where your family member lives and their status, or the kind of business); and your answers about how you like to live (city or quiet places, winters, summers, budget, work rhythm, languages, people around you, safety, jobs). No documents are uploaded.",
    why: "To suggest three EU countries and explain why, using the rules DocRoute checked on official websites and official Eurostat statistics. The suggestions are worked out each time you open the page and are not stored.",
    basis: "Contract (Art. 6(1)(b)).",
    kept: "Until you change or delete it, or delete your account.",
  },
  {
    what: "Saved universities, the route tasks you tick off and the route you confirm as My route (the route page address with your answers in it, such as citizenship, status and move date, plus its title).",
    why: "To remember your shortlist and progress across devices.",
    basis: "Contract (Art. 6(1)(b)).",
    kept: "Until you remove them or delete your account.",
  },
  {
    what: "Your plan (Free or Plus): whether your account has Plus, until when, and how it was given (by the DocRoute team, or bought through Whop). If you buy Plus: the Whop membership ID, its status and a link to manage it. Card and payment details are never stored by DocRoute.",
    why: "To show the features of your plan, such as dates, PDF/PNG and My route.",
    basis: "Contract (Art. 6(1)(b)).",
    kept: "Until your plan changes or you delete your account.",
  },
  {
    what: "Public profile and stories (only if you create them): the name you choose, an optional photo and short text about you, the stories you send with their countries, year, reason for moving, optional university or employer and up to 4 photos, and the comments you write. This information is visible to everyone on DocRoute once published; your email and applicant profile are never shown. Likes: which stories you liked; others see only the number of likes, not who gave them.",
    why: "To show your story and profile on the Stories page so others can learn from your move.",
    basis: "Contract — publishing what you asked us to publish (Art. 6(1)(b)). Please do not include health, religion or other special-category data.",
    kept: "Until you delete it or your account. Stories and comments we decline or hide stay visible only to you until you delete them. Comments you wrote on a story are removed when its author deletes the story.",
  },
  {
    what: "Answers to route questions and your move date while you build a route. These live in the page address (URL) and on your device; we save them in our database only when you confirm the route as My route (see above). On the home page a passport is preselected from the country of your internet connection, which our host adds to the request; it is not stored and you can change it. The paper check preselects it the same way. The papers you tick there stay on your device.",
    why: "So the route can be built, reopened and shared as a link.",
    basis: "Contract (Art. 6(1)(b)).",
    kept: "Not stored by us, apart from technical logs below.",
  },
  {
    what: "Waitlist (only if you press \u201cI want the full route\u201d and tick the consent box): your email address, which route you were viewing (for example study in Slovakia), the time you agreed and the version of the consent text.",
    why: "To email you once if a fuller version of the route launches, and to count how many people want it for each route.",
    basis: "Your consent (GDPR Art. 6(1)(a)). You can withdraw it at any time (see section 5); this does not affect what was done before.",
    kept: `Until we send that one email, until you withdraw, or at most ${WAITLIST_MAX_MONTHS} months after you joined, whichever comes first. Then deleted.`,
  },
  {
    what: "Feedback you send with the feedback form: a rating from 1 to 5 and/or your text, the page address without the part after \u201c?\u201d, and the time. We do not ask who you are; please do not write personal details. If you tell us what the paper check is worth to you, we store the price, the country and the purpose the same way.",
    why: "To find mistakes and improve DocRoute.",
    basis: "Legitimate interest in improving the service (Art. 6(1)(f)).",
    kept: `At most ${FEEDBACK_KEEP_MONTHS} months.`,
  },
  {
    what: "Visit statistics, unless you choose \u201cNecessary only\u201d on the cookie banner or your browser sends Global Privacy Control: page address without the part after \u201c?\u201d (except campaign tags such as utm_source that say which of our posts or channels a link came from), referring site, country or region, browser, operating system and device type. No cookies; a visit is recognised by a hash that is discarded after 24 hours. We see only totals.",
    why: "To see which pages are used and where people get stuck.",
    basis: "Legitimate interest in knowing how the site is used and which of our posts bring visitors (Art. 6(1)(f)). You can object at any time by choosing \u201cNecessary only\u201d on the Cookies page.",
    kept: "Aggregated by Vercel under its Web Analytics terms.",
  },
  {
    what: "Clicks on our short links (addresses starting with /go/, which we put in our own posts and profiles): only a total per link and per day. No IP address, no cookie and nothing else about the person who clicked.",
    why: "To see which of our posts or channels bring visitors.",
    basis: "Legitimate interest in knowing which of our own posts work (Art. 6(1)(f)); no personal data is stored.",
    kept: "As long as the totals are useful; they contain no personal data.",
  },
  {
    what: "Technical data: IP address, browser type, the page requested (including its address), time and errors, recorded automatically by our hosting and database providers.",
    why: "To deliver pages, keep the service secure and fix errors.",
    basis: "Legitimate interest in a secure, working service (Art. 6(1)(f)).",
    kept: "For the providers' standard log periods (typically days to a few weeks).",
  },
  {
    what: "Messages you send us by email.",
    why: "To answer you, fix reported mistakes and handle your requests.",
    basis: "Legitimate interest in answering you (Art. 6(1)(f)); legal obligation for data-protection requests (Art. 6(1)(c)).",
    kept: "As long as needed to deal with the matter, at most 3 years.",
  },
];

const processors = [
  {
    name: "Supabase, Inc.",
    role: "Database, file storage and sign-in (stores your account, profile, saved universities, progress, public profile, photos, stories, comments and likes, waitlist emails and feedback).",
    link: "https://supabase.com/privacy",
  },
  {
    name: "Vercel, Inc.",
    role: "Hosting: delivers the website, records technical logs and counts visits without cookies (Web Analytics), unless you choose \u201cNecessary only\u201d.",
    link: "https://vercel.com/legal/privacy-policy",
  },
  {
    name: "Google LLC / Google Ireland Ltd",
    role: "Only if you choose “Continue with Google”: confirms your identity to us. Gmail also delivers DocRoute's emails from docroutestu@gmail.com (it receives your email address and the message).",
    link: "https://policies.google.com/privacy",
  },
  {
    name: "Whop, Inc.",
    role: "Only if you buy Plus: Whop sells and bills Plus as merchant of record. It receives your email address, payment details and your DocRoute account ID (attached to the checkout so the payment reaches your account), and tells us when Plus starts, renews or ends. Whop is responsible for the payment data under its own privacy policy and keeps records as tax law requires.",
    link: "https://whop.com/privacy/",
  },
  {
    name: "Wikimedia Foundation",
    role: "Photos of universities are loaded from Wikimedia (wikimedia.org), so your browser sends your IP address to Wikimedia when it shows a photo. No account data is shared.",
    link: "https://foundation.wikimedia.org/wiki/Policy:Privacy_policy",
  },
];

export default async function PrivacyPage() {
  await prepareServerLocale();
  const {
    operatorDescription,
    minimumAccountAge,
    supervisoryAuthority,
  } = legalInfo;

  return (
    <LegalPage
      title="Privacy Policy"
      updated={legalInfo.privacyUpdated}
      summary={
        <>
          <p>
            <strong>In short.</strong> We keep only what is needed to build and
            save your route.
          </p>
          <ul>
            <li>
              No advertising, no tracking across sites, no selling of data.
              Anonymous visit statistics without cookies; you can turn them
              off with &ldquo;Necessary only&rdquo;.
            </li>
            <li>
              Nothing is shared with universities, employers or authorities.
            </li>
            <li>
              No documents are uploaded; you never send us your passport. The
              only file you can add is an optional profile photo.
            </li>
            <li>
              Your public name, photo and stories are visible to everyone only
              if you create them; see{" "}
              <Link href="#stories">Public profile and stories</Link>.
            </li>
            <li>
              A waitlist email is used only to write to you once about the
              full route, never for newsletters or advertising.
            </li>
            <li>
              You can download or delete everything from your{" "}
              <Link href="/account">Account</Link> page at any time.
            </li>
          </ul>
        </>
      }
    >
      <h2>1. Who is responsible for your data</h2>
      <p>
        The controller of personal data processed through DocRoute is{" "}
        the operator of DocRoute, {operatorDescription}, who runs DocRoute as a free, non-commercial project. Contact for every
        privacy question or request:{" "}
        <a href={contact.href}>{contact.label}</a>.
        {!contact.isEmail && (
          <>
            {" "}
            GitHub issues are public, so never post personal data there;
            you can download or delete your own data at any time on the{" "}
            <Link href="/account">Account</Link> page, and a private email
            address will be published here soon.
          </>
        )}{" "}
        DocRoute has no
        data protection officer because it is not required to have one.
      </p>
      <p>
        This policy follows the EU General Data Protection Regulation
        (Regulation (EU) 2016/679, &ldquo;GDPR&rdquo;) and the Slovak Act No.
        18/2018 Coll. on the Protection of Personal Data.
      </p>

      <h2>2. What we process, why, and for how long</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Purpose</th>
              <th scope="col">Legal basis</th>
              <th scope="col">Kept</th>
            </tr>
          </thead>
          <tbody>
            {dataRows.map((row) => (
              <tr key={row.what}>
                <td>{row.what}</td>
                <td>{row.why}</td>
                <td>{row.basis}</td>
                <td>{row.kept}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Giving us data is voluntary. Without an email address we cannot create
        an account, but you can still explore universities and build routes
        without one.
      </p>
      <p>
        We do not ask for special categories of data (such as health,
        religion or ethnic origin). Citizenship and residence status are
        needed because the rules depend on them; please do not enter
        anything the forms do not ask for.
      </p>

      <h3 id="stories">Public profile and stories</h3>
      <p>
        A public profile and stories are optional. Your profile photo and story
        photos are made smaller and re-saved in your browser before upload,
        which removes hidden photo data such as GPS location. Story photos are
        kept in a private store and shown through links that expire after an
        hour; until a story is published, only you and the moderators can see
        its photos. Stories, their photos and comments are read by the
        operator or a moderator before they appear. Likes are never shown with
        your name. Anyone can read and copy what is published, so share only
        what you are comfortable with. You can change or remove your name,
        photos, stories and comments on your <Link href="/account">Account</Link> page and
        on <Link href="/stories/new">Share your story</Link>; deleting your
        account removes them all.
      </p>

      <h2>3. Automated matching</h2>
      <p>
        DocRoute automatically compares your profile with published rules and
        shows statuses such as &ldquo;meets&rdquo; or &ldquo;missing
        information&rdquo;. This is information for you only. It is not a
        decision about you, has no legal effect and is not sent to anyone, so
        Article 22 GDPR on automated decisions does not apply. Admission and
        residence decisions are made only by universities and authorities.
      </p>

      <h2>4. Who helps us run DocRoute</h2>
      <p>
        We do not sell or rent personal data and do not share it for
        marketing. These providers process data for us, under their data
        processing terms:
      </p>
      <ul>
        {processors.map((processor) => (
          <li key={processor.name}>
            <strong>{processor.name}</strong> — {processor.role}{" "}
            <a href={processor.link} target="_blank" rel="noreferrer">
              Their privacy policy
            </a>
          </li>
        ))}
      </ul>
      <p>
        Some of these providers are based in the United States or may process
        data there. Such transfers rely on the EU–U.S. Data Privacy Framework
        where the provider is certified, or on the European Commission&apos;s
        Standard Contractual Clauses (GDPR Art. 46) included in the
        providers&apos; data processing terms.
      </p>
      <p>
        We may disclose data to a public authority only where the law
        requires it.
      </p>

      <h2>5. Your rights</h2>
      <p>Under the GDPR you have the right to:</p>
      <ul>
        <li>access your data and get a copy of it (Art. 15);</li>
        <li>have incorrect data corrected (Art. 16);</li>
        <li>have your data deleted (Art. 17);</li>
        <li>restrict processing (Art. 18);</li>
        <li>receive your data in a machine-readable format (Art. 20);</li>
        <li>
          object to processing based on legitimate interest (Art. 21).
        </li>
      </ul>
      <p>
        Most of this you can do yourself: edit your profile at any time, and
        use <strong>Download my data</strong> or{" "}
        <strong>Delete my account</strong> on the{" "}
        <Link href="/account">Account</Link> page. Deleting your account
        removes your account, profile, move profile, plan, saved universities, progress, My route and
        waitlist entries made with the same email from our database
        immediately; copies in our providers&apos; backups are
        overwritten within their backup cycle. For anything else, email{" "}
        <a href={contact.href}>{contact.label}</a>. We answer
        within one month.
      </p>
      <h3 id="waitlist">Leaving the waitlist</h3>
      <p>
        You can withdraw your waitlist consent at any time, as easily as you
        gave it: enter the email below and it is deleted at once. For your
        privacy, the page does not say whether the email was on the list.
      </p>
      <WaitlistLeave />
      <p>
        You also have the right to lodge a complaint with a supervisory
        authority. In Slovakia this is the {supervisoryAuthority.name},{" "}
        {supervisoryAuthority.address},{" "}
        <a href={supervisoryAuthority.url} target="_blank" rel="noreferrer">
          {supervisoryAuthority.url.replace("https://", "")}
        </a>
        . You can also contact the authority in the EU country where you live.
      </p>

      <h2>6. Age</h2>
      <p>
        Accounts are for people aged {minimumAccountAge} or older. If you
        believe a younger person created an account, write to us and we will
        delete it.
      </p>

      <h2>7. Security</h2>
      <p>
        Connections are encrypted (HTTPS). Each saved record is protected by
        database rules so that only you, when signed in, can read or change
        it. Waitlist emails cannot be read through the website at all; only
        the operator sees them. Passwords are never stored in readable form. No system is
        perfectly secure; if a breach likely puts your rights at risk, we
        will notify the authority and, where required, you.
      </p>

      <h2>8. Cookies</h2>
      <p>
        DocRoute uses strictly necessary cookies and browser storage, for
        example to keep you signed in, and anonymous visit statistics without
        cookies, which you can turn off with &ldquo;Necessary only&rdquo;.
        Details are in the{" "}
        <Link href="/cookies">Cookie Policy</Link>.
      </p>

      <h2>9. Changes</h2>
      <p>
        We will update this policy when what we do with data changes, for
        example if paid features or new providers are added. The date at the
        top shows the current version; important changes will be announced
        on the site before they apply.
      </p>
    </LegalPage>
  );
}
