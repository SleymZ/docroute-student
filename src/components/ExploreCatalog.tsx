import Image from "next/image";
import Link from "next/link";

import page from "@/components/page/Page.module.css";
import { PageHead } from "@/components/page/PageHead";
import { programOptions } from "@/data/demo-destinations";
import catalog from "@/data/universities.json";
import { verifiedPrograms } from "@/data/verified-programs";
import { LOCALE_TAGS } from "@/i18n/config";
import { getLocale, getT } from "@/i18n/server";
import { displayCountryName } from "@/lib/country-name";
import { flagSrc } from "@/lib/flags";

import styles from "./ExploreHome.module.css";

const europeanCountryCodes = new Set([
  "AL", "AD", "AM", "AT", "AZ", "BY", "BE", "BA", "BG", "HR",
  "CY", "CZ", "DK", "EE", "FI", "FR", "GE", "DE", "GR", "HU",
  "IS", "IE", "IT", "XK", "LV", "LI", "LT", "LU", "MT", "MD",
  "MC", "ME", "NL", "MK", "NO", "PL", "PT", "RO", "RU", "SM",
  "RS", "SK", "SI", "ES", "SE", "CH", "TR", "UA", "GB", "VA",
]);

type Country = { code: string; name: string; universities: number };

const countries: Country[] = [
  ...catalog.universities
    .reduce((found, university) => {
      if (!europeanCountryCodes.has(university.countryCode)) return found;
      const known = found.get(university.countryCode);
      if (known) known.universities += 1;
      else {
        found.set(university.countryCode, {
          code: university.countryCode,
          name: displayCountryName(university.country),
          universities: 1,
        });
      }
      return found;
    }, new Map<string, Country>())
    .values(),
];

/* Coverage comes from the programme data, so new checked programmes show up
   here without touching this component. */
const checked = countries
  .map((country) => ({
    ...country,
    fields: programOptions.map(
      (field) =>
        verifiedPrograms.filter((program) => program.countryCode === country.code && program.category === field).length,
    ),
  }))
  .filter((country) => country.fields.some(Boolean))
  .sort((a, b) => b.fields.reduce((x, y) => x + y) - a.fields.reduce((x, y) => x + y));

const resultsHref = (values: { country?: string; program?: string }) =>
  `/explore/universities?${new URLSearchParams(values as Record<string, string>)}`;

/** The way into the directory: choose a country, or go straight to the
 *  programmes whose admission rules are checked. */
export async function ExploreCatalog() {
  const locale = await getLocale();
  const t = await getT();
  const collator = new Intl.Collator(LOCALE_TAGS[locale]);
  const sorted = [...countries].sort((a, b) => collator.compare(t(a.name), t(b.name)));

  return (
    <>
      <PageHead
        country="CZ"
        thing="apply"
        below={
          <form action="/explore/universities" className={`desk ${styles.form}`}>
            <label>
              <span>Country</span>
              <select name="country" required defaultValue="">
                <option value="" disabled>
                  Choose a country
                </option>
                {sorted.map((country) => (
                  <option key={country.code} value={country.code}>
                    {country.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Field of study</span>
              <select name="program" defaultValue="">
                <option value="">Any field</option>
                {programOptions.map((field) => (
                  <option key={field} value={field}>
                    {field}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="primary-button">
              Show universities
            </button>
          </form>
        }
      >
        <h1>Universities in Europe</h1>
        <p>
          {catalog.universities.length} universities in {countries.length} countries. The ones whose admission rules we
          have read come first.
        </p>
      </PageHead>

      <div className={`page-container ${page.page}`}>
        <section className={page.section} aria-labelledby="checked-title">
          <div className={page.text}>
            <h2 id="checked-title">Programmes with checked rules</h2>
            <p>
              For these you see what the faculty asks for, the last day to apply, the exam and the fee, each with a link to
              its page.
            </p>
          </div>
          <div className={styles.scroll}>
            <table className={styles.matrix}>
              <thead>
                <tr>
                  <th scope="col">Field of study</th>
                  {checked.map((country) => (
                    <th key={country.code} scope="col">
                      <Link href={resultsHref({ country: country.code })}>
                        <Image src={flagSrc(country.code)} alt="" width={26} height={19} unoptimized />
                        <span>{country.name}</span>
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {programOptions.map((field, index) => (
                  <tr key={field}>
                    <th scope="row">
                      <Link href={resultsHref({ program: field })}>{field}</Link>
                    </th>
                    {checked.map((country) => (
                      <td key={country.code}>
                        {country.fields[index] ? (
                          <Link href={resultsHref({ country: country.code, program: field })}>{country.fields[index]}</Link>
                        ) : (
                          <span aria-label="none yet">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link href="/deadlines" className="secondary-button">
            All application deadlines
          </Link>
        </section>

        <section className={page.next}>
          <div>
            <h2>Europe&apos;s top 100 universities</h2>
            <p>Entry requirements, fees and last days to apply for the hundred universities with the most cited research.</p>
          </div>
          <Link href="/explore/top" className="secondary-button">
            Open the top 100
          </Link>
        </section>

        <nav className={page.section} aria-labelledby="every-country-title">
          <h2 id="every-country-title">Every country</h2>
          <ul className={styles.countries}>
            {sorted.map((country) => (
              <li key={country.code}>
                <Link href={resultsHref({ country: country.code })}>
                  <Image src={flagSrc(country.code)} alt="" width={24} height={18} unoptimized />
                  <span>{country.name}</span>
                  <small translate="no">{country.universities}</small>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}
