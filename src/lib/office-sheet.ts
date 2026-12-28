import type { FilingCountry, Paper } from "@/data/filing-papers";
import type { MovePurpose } from "@/data/move-purposes";
import { regionName } from "@/data/region-names";
import { stampFor, type FilingQuery, type PaperResult } from "@/lib/paper-check";

// The page for the counter: the papers under the names the office uses, in
// Slovak or Czech, and a letter that asks the embassy for a day. These words
// stay as they are in every site language.

type Words = {
  lang: "sk" | "cs";
  title: string;
  name: string;
  born: string;
  citizenship: string;
  passport: string;
  paper: string;
  issued: string;
  attached: string;
  filed: string;
  signature: string;
};

export const sheetWords: Record<FilingCountry, Words> = {
  SK: {
    lang: "sk",
    title: "Zoznam predložených dokladov",
    name: "Meno a priezvisko",
    born: "Dátum narodenia",
    citizenship: "Štátna príslušnosť",
    passport: "Číslo cestovného dokladu",
    paper: "Doklad",
    issued: "Vydaný",
    attached: "Priložený",
    filed: "Dátum podania žiadosti",
    signature: "Podpis",
  },
  CZ: {
    lang: "cs",
    title: "Seznam předložených dokladů",
    name: "Jméno a příjmení",
    born: "Datum narození",
    citizenship: "Státní příslušnost",
    passport: "Číslo cestovního dokladu",
    paper: "Doklad",
    issued: "Vydán",
    attached: "Přiložen",
    filed: "Datum podání žádosti",
    signature: "Podpis",
  },
};

/** What the application is called, after "žiadosť o" and "žádost o". */
const applications: Record<FilingCountry, Record<MovePurpose, string>> = {
  SK: {
    study: "udelenie prechodného pobytu na účel štúdia",
    work: "udelenie prechodného pobytu na účel zamestnania",
    family: "udelenie prechodného pobytu na účel zlúčenia rodiny",
    business: "udelenie prechodného pobytu na účel podnikania",
  },
  CZ: {
    study: "povolení k dlouhodobému pobytu za účelem studia",
    work: "zaměstnaneckou kartu",
    family: "povolení k dlouhodobému pobytu za účelem společného soužití rodiny",
    business: "udělení dlouhodobého víza za účelem podnikání",
  },
};

export const applicationName = ({ to, purpose }: Pick<FilingQuery, "to" | "purpose">) =>
  `${to === "SK" ? "Žiadosť o" : "Žádost o"} ${applications[to][purpose]}`;

/** "10. 6. 2027": how both countries write a date. */
export function officeDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day}. ${month}. ${year}`;
}

/** The country as the office writes it. */
export function officeCountry(code: string, to: FilingCountry): string {
  try {
    return new Intl.DisplayNames([sheetWords[to].lang], { type: "region" }).of(code) ?? regionName(code);
  } catch {
    return regionName(code);
  }
}

export const officePaperName = (paper: Paper, to: FilingCountry) =>
  paper.country ? `${paper.official}: ${officeCountry(paper.country, to)}` : paper.official;

export type SheetRow = { id: string; name: string; title: string; country: string | null; issued: string | null };

/** Everything that goes into the folder. What the embassy does not need, and
 *  the fee, which is no paper, stay out. */
export function sheetRows(results: readonly PaperResult[], to: FilingCountry): SheetRow[] {
  return results
    .filter(({ paper, state }) => !state.skip && paper.id !== "fee" && paper.id !== "confirmation")
    .map(({ paper, state }) => ({
      id: paper.id,
      name: officePaperName(paper, to),
      title: paper.title,
      country: paper.country ?? null,
      issued: state.have && state.issued ? officeDate(state.issued) : null,
    }));
}

/** The letter that asks for a day and about the stamp before anybody pays. */
export function embassyLetter(query: FilingQuery, papers: readonly Paper[], today: string): { subject: string; text: string } {
  const { to, purpose, who, on, from } = query;
  const child = who === "child" || who === "teen";
  const stamped = papers.some((paper) => stampFor(paper, query, today) !== null);
  const country = officeCountry(from, to);
  if (to === "SK") {
    return {
      subject: "Termín na podanie žiadosti o prechodný pobyt",
      text: [
        "Dobrý deň,",
        `chcem ${child ? "za svoje dieťa " : ""}podať žiadosť o ${applications.SK[purpose]}. Prosím o termín okolo ${officeDate(on)}.`,
        [
          "Potvrďte mi, prosím, aj tieto veci:",
          ...(stamped ? [`- či na verejných listinách z krajiny ${country} vyžadujete apostille alebo superlegalizáciu,`] : []),
          "- či musí preklad vyhotovený mimo Slovenska overiť vaše zastupiteľstvo,",
          "- v akej mene a akým spôsobom sa platí správny poplatok.",
        ].join("\n"),
        "Ďakujem.",
      ].join("\n\n"),
    };
  }
  const kind = purpose === "business" ? "dlouhodobé vízum" : purpose === "work" ? "zaměstnaneckou kartu" : "dlouhodobý pobyt";
  return {
    subject: `Termín k podání žádosti o ${kind}`,
    text: [
      "Dobrý den,",
      `chci ${child ? "za své dítě " : ""}podat žádost o ${applications.CZ[purpose]}. Prosím o termín kolem ${officeDate(on)}.`,
      [
        "Potvrďte mi prosím také:",
        ...(stamped ? [`- zda na veřejných listinách ze země ${country} vyžadujete apostilu nebo superlegalizaci,`] : []),
        "- v jaké měně a jakým způsobem se platí poplatek.",
      ].join("\n"),
      "Děkuji.",
    ].join("\n\n"),
  };
}
