import type { SillThing } from "@/lib/house";
import type { RouteSource } from "@/types/route-preview";

// What has to lie on the counter on the day someone files a first
// application for residence in Slovakia or Czechia, from abroad. Read on
// 2026-12-28 on the pages listed in filingSources: the Slovak act on the
// residence of foreigners (sections 32 and 33) and IOM's Migration
// Information Centre, and the Czech Ministry of Foreign Affairs. Only what
// these pages say is written here. No time is given for an apostille or a
// translation, because none is published.
//
// Amounts repeat the checked rules of the routes (slovakia-*.ts,
// czechia-residence.ts); tests/paper-check.test.ts compares them.

export const FILING_CHECKED = "2026-12-28";

export type FilingCountry = "SK" | "CZ";
export const filingCountries: readonly FilingCountry[] = ["SK", "CZ"];

const mic = "IOM Migration Information Centre";
const mzv = "Ministry of Foreign Affairs of the Czech Republic";
const skJustice = "Ministry of Justice of the Slovak Republic";
const czJustice = "Ministry of Justice of the Czech Republic";
const mzvBase = "https://mzv.gov.cz/jnp/cz/informace_pro_cizince/";
const official = { checkedAt: FILING_CHECKED, authority: "official" as const };
const guidance = { checkedAt: FILING_CHECKED, authority: "authoritative-guidance" as const };

export const filingSources = {
  skAct: {
    id: "sk-act-404-2011",
    title: "Zákon č. 404/2011 Z. z. o pobyte cudzincov, §§ 24, 32, 33",
    publisher: "Slov-Lex",
    url: "https://static.slov-lex.sk/static/SK/ZZ/2011/404/20260715.html",
    ...official,
  },
  skApplication: {
    id: "iom-application",
    title: "Application for temporary residence (updated 23 July 2026)",
    publisher: mic,
    url: "https://mic.iom.sk/en/residence/temporary-residence/233-application-for-temporary-residence.html",
    ...guidance,
  },
  skPurpose: {
    id: "iom-purpose",
    title: "How to document the purpose of residence? (updated 11 August 2026)",
    publisher: mic,
    url: "https://mic.iom.sk/en/residence/temporary-residence/234-how-to-document-the-purpose-of-residence.html",
    ...guidance,
  },
  skPermit: {
    id: "iom-single-permit",
    title: "Single Permit (updated 11 August 2026)",
    publisher: mic,
    url: "https://mic.iom.sk/en/work/3.html",
    ...guidance,
  },
  skFamily: {
    id: "iom-family",
    title: "Prechodný pobyt - Zlúčenie rodiny (updated 30 July 2026)",
    publisher: mic,
    url: "https://mic.iom.sk/sk/pobyt2/prechodny-pobyt/993-prechodny-pobyt-zlucenie-rodiny.html",
    ...guidance,
  },
  skStudy: {
    id: "iom-study",
    title: "Temporary residence – study",
    publisher: mic,
    url: "https://mic.iom.sk/en/residence/temporary-residence/985-temporary-residence-study.html",
    ...guidance,
  },
  skTreaties: {
    id: "sk-justice-treaties",
    title: "Dvojstranné zmluvy, ktoré odstraňujú požiadavku vyššieho overenia (10 August 2023)",
    publisher: skJustice,
    url: "https://www.justice.gov.sk/dokumenty/2023/08/Dvojstranne-zmluvy-ulahcujuce-vyssie-overenie-rev.-10.8.2023.pdf",
    ...official,
  },
  czStudy: {
    id: "mzv-study",
    title: "Dlouhodobý pobyt za účelem studia",
    publisher: mzv,
    url: `${mzvBase}pobytova_opravneni_k_pobytu_nad_90_dnu/studium_dlouhodobe.html`,
    ...official,
  },
  czWork: {
    id: "mzv-work",
    title: "Zaměstnanecká karta",
    publisher: mzv,
    url: `${mzvBase}pobytova_opravneni_k_pobytu_nad_90_dnu/zamestnanecka_karta.html`,
    ...official,
  },
  czBusiness: {
    id: "mzv-business",
    title: "Dlouhodobé vízum za účelem podnikání",
    publisher: mzv,
    url: `${mzvBase}pobytova_opravneni_k_pobytu_nad_90_dnu/podnikani.html`,
    ...official,
  },
  czFamily: {
    id: "mzv-family",
    title: "Dlouhodobý pobyt za účelem společného soužití rodiny",
    publisher: mzv,
    url: `${mzvBase}pobytova_opravneni_k_pobytu_nad_90_dnu/slouceni_rodiny_1.html`,
    ...official,
  },
  czPassport: {
    id: "mzv-passport",
    title: "Cestovní doklad",
    publisher: mzv,
    url: `${mzvBase}prehled_nalezitosti/cestovni_doklad.html`,
    ...official,
  },
  czPhoto: {
    id: "mzv-photo",
    title: "Fotografie",
    publisher: mzv,
    url: `${mzvBase}prehled_nalezitosti/fotografie.html`,
    ...official,
  },
  czHousing: {
    id: "mzv-housing",
    title: "Ubytování",
    publisher: mzv,
    url: `${mzvBase}prehled_nalezitosti/doklad_o_ubytovani.html`,
    ...official,
  },
  czFunds: {
    id: "mzv-funds",
    title: "Finanční prostředky",
    publisher: mzv,
    url: `${mzvBase}prehled_nalezitosti/doklad_o_financich.html`,
    ...official,
  },
  czRecord: {
    id: "mzv-record",
    title: "Rejstřík trestů",
    publisher: mzv,
    url: `${mzvBase}prehled_nalezitosti/rejstrik_trestu.html`,
    ...official,
  },
  czStamp: {
    id: "mzv-stamp",
    title: "Postup při ověřování cizozemských listin pro jejich použití v České republice",
    publisher: mzv,
    url: "https://mzv.gov.cz/jnp/cz/cestujeme/overovani_listin/postup_pri_overovani_cizozemskych_listin.html",
    ...official,
  },
  czTreaties: {
    id: "cz-justice-treaties",
    title: "Ověřování listin na Ministerstvu spravedlnosti ČR (18 May 2026)",
    publisher: czJustice,
    url: "https://msp.gov.cz/documents/d/msp/prirucka_18-5-2026-pdf",
    ...official,
  },
} satisfies Record<string, RouteSource>;

export type FilingSourceId = keyof typeof filingSources;

/** Countries whose official papers a treaty on legal assistance can free
 *  from the apostille. Both ministries of justice add a warning: an office
 *  that is not a court may still ask for one, so ask it first. Left out:
 *  treaties that cover only courts (Montenegro, Moldova and Turkey for
 *  Slovakia; Georgia for Czechia) and those the Czech ministry says not to
 *  rely on (Russia, Belarus, Yemen). */
export const treatyCountries: Readonly<Record<FilingCountry, readonly string[]>> = {
  SK: ["AF", "AL", "BA", "BY", "CU", "DZ", "KP", "MK", "MN", "RS", "RU", "SY", "UA", "VN"],
  CZ: ["AF", "AL", "BA", "CU", "DZ", "KG", "MD", "ME", "MK", "MN", "RS", "SY", "UA", "UZ", "VN", "XK"],
};

export type Paper = {
  id: string;
  title: string;
  /** What the office calls it. */
  official: string;
  /** What to do to get it, for the list of next steps. */
  todo: string;
  /** What stands in its window. */
  thing: SillThing;
  /** What it has to be. */
  text: string;
  /** What to know about the country that issues it. */
  note?: string;
  /** Who gives it: an office or bank at home, the new country, yourself. */
  from: "home" | "there" | "you";
  /** How old it may be on the day of filing; null: any age. */
  maxAgeDays: number | null;
  /** Comes from an office abroad: needs an apostille or legalisation. */
  stamp: boolean;
  /** Usually not in the language of the office. */
  translate: boolean;
  /** Only the original will do. */
  original: boolean;
  source: FilingSourceId;
  /** Some people do not need it: how they say so. */
  optional?: string;
  /** A criminal record: the country that issues it. */
  country?: string;
};

const paper = (
  id: string,
  title: string,
  officialName: string,
  todo: string,
  thing: SillThing,
  text: string,
  rest: Partial<Paper> & Pick<Paper, "from" | "source">,
): Paper => ({
  id,
  title,
  official: officialName,
  todo,
  thing,
  text,
  maxAgeDays: null,
  stamp: false,
  translate: false,
  original: false,
  ...rest,
});

// ---------------------------------------------------------------- Slovakia

const SK_DAYS = 90;
const skCardText = "The residence card costs €10 within 30 days or €39 within 2 working days.";
const skFee = (text: string, source: FilingSourceId = "skApplication") =>
  paper("fee", "Fee", "Správny poplatok", "Have the fee ready", "fee", text, { from: "you", source });
const skMoney = (id: string, title: string, officialName: string, text: string, own: boolean) =>
  paper(id, title, officialName, "Ask the bank for a statement of the balance", "money", text, {
    from: "home",
    maxAgeDays: SK_DAYS,
    translate: own,
    source: "skApplication",
  });

export const slovakPapers = {
  form: paper(
    "form",
    "Application form",
    "Žiadosť o udelenie prechodného pobytu",
    "Fill in the application form",
    "contract",
    "The official form, filled in completely in Slovak and signed.",
    { from: "you", original: true, source: "skFamily" },
  ),
  passport: paper(
    "passport",
    "Passport",
    "Platný cestovný doklad",
    "Check your passport",
    "file",
    "It must be valid on the day you apply.",
    { from: "home", original: true, source: "skAct" },
  ),
  admission: paper(
    "admission",
    "Letter of admission",
    "Potvrdenie o prijatí na štúdium",
    "Ask the school for the letter of admission",
    "apply",
    "Signed by someone who may act for the school, for example the dean or the director. It may be older than 90 days.",
    { from: "there", source: "skPurpose" },
  ),
  confirmation: paper(
    "confirmation",
    "Labour office confirmation",
    "Potvrdenie o možnosti obsadenia voľného pracovného miesta",
    "Ask your employer for the date of the labour office confirmation",
    "vacancy",
    "The labour office sends it to the embassy itself. You only need its date: apply within 180 days of it.",
    { from: "there", maxAgeDays: 180, source: "skPermit" },
  ),
  record: paper(
    "record",
    "Criminal record",
    "Výpis z registra trestov",
    "Order the criminal record",
    "record",
    "From the country of your passport.",
    { from: "home", maxAgeDays: SK_DAYS, stamp: true, translate: true, source: "skApplication" },
  ),
  housing: paper(
    "housing",
    "Proof of accommodation",
    "Doklad o zabezpečení ubytovania",
    "Arrange the proof of accommodation",
    "report",
    "For at least 6 months: a statement of all the owners or a lease, with every signature notarised, or a letter from a hotel or dormitory.",
    { from: "there", maxAgeDays: SK_DAYS, source: "skApplication" },
  ),
  sharedHousing: paper(
    "housing",
    "Proof of a shared home",
    "Doklad o zabezpečení spoločného ubytovania",
    "Ask your relative for the proof of a shared home",
    "report",
    "For at least 6 months, together with the relative you are joining, who has to provide it: a statement of all the owners or a lease, with every signature notarised.",
    { from: "there", maxAgeDays: SK_DAYS, source: "skFamily" },
  ),
  plan: paper(
    "plan",
    "Business plan",
    "Podnikateľský zámer",
    "Write the business plan",
    "setup",
    "On the template of the Ministry of Economy, with papers that show the business is real: contracts, the trade licence or the company extract.",
    { from: "you", maxAgeDays: SK_DAYS, source: "skPurpose" },
  ),
  ownMoney: skMoney(
    "own-money",
    "Bank statement: your own account",
    "Potvrdenie o zostatku na účte",
    "In your name, with at least €3,542.64 for a stay of more than a year. The bank may be in Slovakia or at home.",
    true,
  ),
  traderMoney: skMoney(
    "business-money",
    "Bank statement: business account",
    "Potvrdenie o zostatku na účte zriadenom na účely podnikania",
    "A second account, opened for the business, with at least €5,904.40.",
    true,
  ),
  companyMoney: skMoney(
    "business-money",
    "Bank statement: business account",
    "Potvrdenie o zostatku na účte zriadenom na účely podnikania",
    "A second account, opened for the business, with at least €29,522.",
    true,
  ),
  marriage: paper(
    "civil",
    "Marriage certificate",
    "Sobášny list",
    "Get the marriage certificate",
    "civil",
    "It proves the family link and may be older than 90 days.",
    { from: "home", stamp: true, translate: true, source: "skFamily" },
  ),
  birth: paper(
    "civil",
    "Birth certificate of the child",
    "Rodný list dieťaťa",
    "Get the birth certificate",
    "civil",
    "It proves the family link and may be older than 90 days.",
    { from: "home", stamp: true, translate: true, source: "skFamily" },
  ),
  relative: paper(
    "relative",
    "Residence card of the relative you are joining",
    "Doklad o pobyte rodinného príslušníka",
    "Ask your relative for a copy of the residence card",
    "card",
    "It shows that this person lives in Slovakia. A copy has to be notarised.",
    { from: "there", source: "skPurpose" },
  ),
  single: paper(
    "single",
    "Statement that the child is single",
    "Čestné vyhlásenie, že dieťa je slobodné",
    "Sign the statement that the child is single",
    "letter",
    "Signed by the parent. The signature has to be notarised.",
    { from: "you", stamp: true, translate: true, source: "skFamily" },
  ),
  consent: paper(
    "consent",
    "Consent of the other parent",
    "Súhlas druhého rodiča",
    "Get the consent of the other parent",
    "letter",
    "From a parent who does not have custody but has the right to see the child. The signature has to be notarised.",
    {
      from: "home",
      maxAgeDays: SK_DAYS,
      stamp: true,
      translate: true,
      source: "skFamily",
      optional: "There is no such parent",
    },
  ),
  alone: paper(
    "alone",
    "Proof that you are single or widowed",
    "Doklad o osobnom stave",
    "Get the proof that you are single or widowed",
    "official",
    "For example the death certificate of your husband or wife.",
    { from: "home", stamp: true, translate: true, source: "skPurpose" },
  ),
  dependent: paper(
    "dependent",
    "Proof that you depend on your child's care",
    "Doklad o odkázanosti na starostlivosť",
    "Get the medical certificate",
    "medical",
    "For example a medical certificate.",
    { from: "home", stamp: true, translate: true, source: "skPurpose" },
  ),
  feeStudy: skFee(`No application fee is listed for study. ${skCardText}`),
  feeWork: skFee(`€250 for the application. ${skCardText}`),
  feeFamily: skFee(`€200 for the application. ${skCardText}`, "skFamily"),
  feeChild: skFee(`No application fee for a child under 18. ${skCardText}`, "skFamily"),
  feeBusiness: skFee(`€350 for the application at an embassy. ${skCardText}`),
};

// ----------------------------------------------------------------- Czechia

const CZ_DAYS = 180;
const czForm = (officialName: string, text: string, source: FilingSourceId) =>
  paper("form", "Application form", officialName, "Fill in the application form", "contract", text, { from: "you", original: true, source });
const czFunds = (text: string, source: FilingSourceId = "czFunds") =>
  paper("funds", "Proof of money", "Doklad o finančních prostředcích", "Get the proof of money", "money", text, {
    from: "home",
    maxAgeDays: CZ_DAYS,
    translate: true,
    source,
  });
const czCivil = (title: string, officialName: string, todo: string) =>
  paper(
    "civil",
    title,
    officialName,
    todo,
    "civil",
    "It proves the family link. Bring the original. The page on family reunion does not say whether it may be older than 180 days: if yours is, ask the embassy.",
    { from: "home", stamp: true, translate: true, original: true, source: "czFamily" },
  );
const czConsent = (text: string) =>
  paper("consent", "Consent of the parents", "Souhlas rodičů s cestou dítěte", "Get the consent of the parents", "letter", text, {
    from: "you",
    maxAgeDays: CZ_DAYS,
    translate: true,
    original: true,
    source: "czStudy",
    optional: "The embassy does not ask me for it",
  });
const czFee = (text: string, source: FilingSourceId) =>
  paper("fee", "Fee", "Poplatek", "Have the fee ready", "fee", text, { from: "you", source });

export const czechPapers = {
  formStudy: czForm("Žádost o povolení k dlouhodobému pobytu", "The official green form, filled in and signed.", "czStudy"),
  formFamily: czForm("Žádost o povolení k dlouhodobému pobytu", "The official green form, filled in and signed.", "czFamily"),
  formWork: czForm("Žádost o zaměstnaneckou kartu", "With the number of the job from the central register of vacancies.", "czWork"),
  formBusiness: czForm("Žádost o udělení dlouhodobého víza", "In field 28, the purpose of the stay, tick “Podnikání”.", "czBusiness"),
  passport: paper(
    "passport",
    "Passport",
    "Cestovní doklad",
    "Check your passport",
    "file",
    "Issued in the last 10 years, valid for at least 3 months after you plan to leave Czechia, with at least 2 empty pages.",
    { from: "home", original: true, source: "czPassport" },
  ),
  photos: paper(
    "photos",
    "Two photos",
    "2 fotografie",
    "Get two photos",
    "photos",
    "35 × 45 mm, seen from the front, as you look today.",
    { from: "you", source: "czPhoto" },
  ),
  admission: paper(
    "admission",
    "Confirmation of admission",
    "Potvrzení o přijetí ke studiu",
    "Ask the university for the confirmation of admission",
    "apply",
    "For an accredited university programme, or for a preparation course run by a public university. Bring the original.",
    { from: "there", maxAgeDays: CZ_DAYS, original: true, source: "czStudy" },
  ),
  contract: paper(
    "contract",
    "Work contract or the promise of one",
    "Pracovní smlouva nebo smlouva o smlouvě budoucí",
    "Sign the contract with the employer",
    "vacancy",
    "With at least the minimum wage and 15 hours a week. Bring the original.",
    { from: "there", maxAgeDays: CZ_DAYS, original: true, source: "czWork" },
  ),
  skills: paper(
    "skills",
    "Proof of your qualifications",
    "Doklady k prokázání odborné způsobilosti",
    "Prepare the proof of your qualifications",
    "apply",
    "The diploma or certificate that the job asks for. It may be older than 180 days.",
    { from: "home", stamp: true, translate: true, source: "czWork", optional: "The job does not ask for one" },
  ),
  register: paper(
    "register",
    "Extract from the trade or company register",
    "Doklad o zápisu do příslušného rejstříku",
    "Get the extract from the register",
    "setup",
    "It proves that the business is registered in Czechia. Bring the original.",
    { from: "there", maxAgeDays: CZ_DAYS, original: true, source: "czBusiness" },
  ),
  marriage: czCivil("Marriage certificate", "Oddací list", "Get the marriage certificate"),
  birth: czCivil("Birth certificate of the child", "Rodný list dítěte", "Get the birth certificate"),
  housing: paper(
    "housing",
    "Proof of accommodation",
    "Doklad o ubytování",
    "Arrange the proof of accommodation",
    "report",
    "A lease with proof that the landlord may let the flat, a letter from a dormitory or hostel, or the owner's confirmation with a verified signature.",
    { from: "there", maxAgeDays: CZ_DAYS, source: "czHousing" },
  ),
  fundsStudy: czFunds(
    "At least CZK 78,250 for six months or CZK 115,810 for a year: a bank statement with an international card in your name, a scholarship or a grant.",
  ),
  fundsMinor: czFunds(
    "Under 18 half is enough: CZK 39,125 for six months or CZK 57,905 for a year. A bank statement with an international card, a scholarship or a grant.",
  ),
  fundsFamily: czFunds(
    "Regular income of the family. Together it must cover the subsistence minimum of every member and the cost of housing.",
    "czFamily",
  ),
  fundsBusiness: czFunds("At least CZK 156,500: a bank statement with an international card in your name."),
  record: paper(
    "record",
    "Criminal record",
    "Výpis z rejstříku trestů",
    "Order the criminal record",
    "record",
    "From the country of your passport. With two citizenships you need one from each.",
    { from: "home", maxAgeDays: CZ_DAYS, stamp: true, translate: true, source: "czRecord" },
  ),
  consentStudent: czConsent("Signed by both parents. The signatures do not have to be verified. Bring the original."),
  consentChild: czConsent(
    "Signed by the parent who stays behind, if the child joins the other one in Czechia. The signature does not have to be verified. Bring the original.",
  ),
  feeWork: czFee("CZK 5,000 at the embassy.", "czWork"),
  feeBusiness: czFee("CZK 5,000 at the embassy.", "czBusiness"),
  feeStudy: czFee("By the price list of the embassy.", "czStudy"),
  feeFamily: czFee("By the price list of the embassy.", "czFamily"),
};

// ---------------------------------------------- what an office does with it

export type FilingOutcome = { incomplete: string; notYet: string; copies: string };

const skNotYet = "Health insurance and the medical report. You need them only after you have the residence card.";
const czNotYet = "Travel insurance. The embassy asks for it only after it has approved the application.";
const skCopies = "Do not hand in the originals of important papers. Have notarised copies made and keep the originals.";
const czCopies = "Bring a set of plain copies of everything as well.";

/** The page of the ministry on each Czech application: it names the papers,
 *  their age, the language, the copies and what happens if one is missing. */
export const czechPages = {
  study: "czStudy",
  work: "czWork",
  family: "czFamily",
  business: "czBusiness",
} as const satisfies Record<string, FilingSourceId>;

export const filingOutcomes = {
  sk: {
    incomplete:
      "If a paper is missing or too old, the office does not take the application. You get a list of what is missing and have to come again.",
    notYet: skNotYet,
    copies: skCopies,
  },
  skWork: {
    incomplete:
      "The office takes the application even if a paper is missing, but you have 15 days to bring it. After that it closes the case.",
    notYet: skNotYet,
    copies: skCopies,
  },
  cz: {
    incomplete:
      "If a paper is missing or too old, the office stops the case until you bring it, and the decision comes later.",
    notYet: czNotYet,
    copies: czCopies,
  },
  czBusiness: {
    incomplete: "If a paper is missing or too old, the office does not take the application and returns it to you.",
    notYet: czNotYet,
    copies: czCopies,
  },
} satisfies Record<string, FilingOutcome>;
