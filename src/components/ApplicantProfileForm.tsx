"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileCheck2,
  GraduationCap,
  Languages,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";

import { CountryPicker } from "@/components/CountryPicker";
import { useApplicantProfile } from "@/hooks/useApplicantProfile";
import { applicantCountryOptions, citizenshipCountryOptions } from "@/data/applicant-countries";
import { programOptions } from "@/data/demo-destinations";
import {
  findResidenceStatusConflict,
  formatDegreeLevel,
  getResidenceStatusLabel,
  isDegreeLevel,
  isStudyIntake,
  waiverEvidenceLabels,
} from "@/lib/profile-options";
import { createProfileSearchParams, parseApplicantProfile } from "@/lib/profile-query";
import { quickResidenceStatus, quickStudyLanguageCodes } from "@/lib/quick-profile";
import { saveApplicantProfile } from "@/lib/supabase/applicant-profile";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type {
  ApplicantLanguage,
  ApplicantProfile,
  CefrLevel,
  CurrentResidenceStatus,
  DegreeLevel,
  EducationStatus,
  GradeScale,
  StudyIntake,
  WaiverEvidence,
} from "@/types/admission";
import { degreeLevels, studyIntakes } from "@/types/admission";

import styles from "./ApplicantProfileForm.module.css";
import { flagSrc } from "@/lib/flags";
import { PassportWarning } from "@/components/PassportWarning";

type LanguageRow = ApplicantLanguage & {
  id: string;
};

const languageOptions = [
  { code: "sk", name: "Slovak" },
  { code: "cs", name: "Czech" },
  { code: "en", name: "English" },
  { code: "de", name: "German" },
  { code: "fr", name: "French" },
  { code: "es", name: "Spanish" },
  { code: "it", name: "Italian" },
  { code: "pl", name: "Polish" },
  { code: "ro", name: "Romanian" },
  { code: "bg", name: "Bulgarian" },
  { code: "uk", name: "Ukrainian" },
  { code: "ru", name: "Russian" },
  { code: "he", name: "Hebrew" },
  { code: "ar", name: "Arabic" },
  { code: "hi", name: "Hindi" },
  { code: "tr", name: "Turkish" },
  { code: "zh", name: "Chinese" },
  // Official languages of EU countries, so the quick check can name them.
  { code: "nl", name: "Dutch" },
  { code: "hu", name: "Hungarian" },
  { code: "hr", name: "Croatian" },
  { code: "fi", name: "Finnish" },
  { code: "sv", name: "Swedish" },
  { code: "lt", name: "Lithuanian" },
  { code: "lv", name: "Latvian" },
  { code: "et", name: "Estonian" },
  { code: "el", name: "Greek" },
  { code: "pt", name: "Portuguese" },
  { code: "da", name: "Danish" },
  { code: "sl", name: "Slovenian" },
  { code: "mt", name: "Maltese" },
  { code: "other", name: "Another language" },
];

const countryOptions = applicantCountryOptions;

const quickLevels: Array<{ value: CefrLevel; label: string }> = [
  { value: "A2", label: "Beginner (A2 or lower)" },
  { value: "B1", label: "B1" },
  { value: "B2", label: "B2" },
  { value: "C1", label: "C1" },
  { value: "C2", label: "C2" },
  { value: "native", label: "Native" },
];


// Each option belongs to the verified programmes of one destination.
const waiverOptions: Array<{
  value: WaiverEvidence;
  label: string;
  description: string;
  countryCode: string;
}> = [
  {
    value: "math-matura-60",
    countryCode: "SK",
    label: waiverEvidenceLabels["math-matura-60"],
    description: "Slovak external mathematics maturita percentile of at least 60, not just a completed exam",
  },
  {
    value: "scio-math-60",
    countryCode: "SK",
    label: waiverEvidenceLabels["scio-math-60"],
    description: "NPS Mathematics percentile of at least 60",
  },
  {
    value: "scio-general-70",
    countryCode: "SK",
    label: waiverEvidenceLabels["scio-general-70"],
    description: "General study aptitude percentile of at least 70",
  },
  {
    value: "ccna",
    countryCode: "SK",
    label: waiverEvidenceLabels["ccna"],
    description: "Official networking industry certificate",
  },
  {
    value: "fri-course",
    countryCode: "SK",
    label: waiverEvidenceLabels["fri-course"],
    description: "Completed specialist course organised by the faculty",
  },
  {
    value: "regional-olympiad",
    countryCode: "SK",
    label: waiverEvidenceLabels["regional-olympiad"],
    description: "Successful regional mathematics, physics or informatics olympiad solver, or second round of Mladý účtovník during secondary school",
  },
  {
    value: "sk-matura-math-75",
    countryCode: "CZ",
    label: waiverEvidenceLabels["sk-matura-math-75"],
    description: "Slovak maturita taken in 2025/26 or 2026/27 with at least 75% in the external part of the mathematics exam",
  },
  {
    value: "cz-matura-math-plus-68",
    countryCode: "CZ",
    label: waiverEvidenceLabels["cz-matura-math-plus-68"],
    description: "Czech maturita in 2025/26 or 2026/27 and the CERMAT Matematika rozšiřující exam with at least 68%",
  },
  {
    value: "mff-math-average-1-5",
    countryCode: "CZ",
    label: waiverEvidenceLabels["mff-math-average-1-5"],
    description: "Maturita in 2025/26 or 2026/27 at a Czech, Slovak or European school; maths average no higher than 1.5 over the final reports of years 1–3 and the half-year report of year 4",
  },
  {
    value: "mff-olympiad",
    countryCode: "CZ",
    label: waiverEvidenceLabels["mff-olympiad"],
    description: "For example the national round of the Mathematical Olympiad (A or P), Physics Olympiad (A) or Informatics Olympiad (A), or a successful regional-round solver of a listed competition",
  },
  {
    value: "mff-seminar",
    countryCode: "CZ",
    label: waiverEvidenceLabels["mff-seminar"],
    description: "Successful solver certificate from an MFF UK seminar (mathematics, physics, programming or M&M)",
  },
  {
    value: "ap-exam-4-5",
    countryCode: "CZ",
    label: waiverEvidenceLabels["ap-exam-4-5"],
    description: "AP Calculus AB/BC or AP Physics 1/2 taken by May 2026, confirmed through the Centre for Talented Youth",
  },
  {
    value: "cvut-cermat-math-75",
    countryCode: "CZ",
    label: waiverEvidenceLabels["cvut-cermat-math-75"],
    description: "ČVUT FIT: CERMAT Matematika rozšiřující with at least 75%, in the 2025/26 or 2026/27 maturita year",
  },
  {
    value: "scio-math-90",
    countryCode: "CZ",
    label: waiverEvidenceLabels["scio-math-90"],
    description: "ČVUT FIT: SCIO National Comparative Exam in Mathematics (Czech or Slovak version), 30 Jan – 24 Apr 2027 dates",
  },
  {
    value: "scio-osp-90",
    countryCode: "CZ",
    label: waiverEvidenceLabels["scio-osp-90"],
    description: "ČVUT FIT: SCIO General Study Aptitude test (Czech or Slovak version), 5 Dec 2026 – 24 Apr 2027 dates",
  },
  {
    value: "mensa-130",
    countryCode: "CZ",
    label: waiverEvidenceLabels["mensa-130"],
    description: "ČVUT FIT: official Mensa Česko confirmation of an adult IQ test result of 130 or more",
  },
  {
    value: "cvut-fiks",
    countryCode: "CZ",
    label: waiverEvidenceLabels["cvut-fiks"],
    description: "ČVUT FIT: winner's diploma from the FIKS programming competition in the last 4 years",
  },
  {
    value: "cvut-national-competition",
    countryCode: "CZ",
    label: waiverEvidenceLabels["cvut-national-competition"],
    description: "ČVUT FIT: national round, or nomination from the regional round, of the maths, informatics or physics olympiad, SOČ or a comparable national contest in the last 3 years",
  },
];

function getCountry(code: string) {
  return countryOptions.find((country) => country.code === code);
}

export function ApplicantProfileForm() {
  const searchParams = useSearchParams();
  const profileState = useApplicantProfile(searchParams, {
    destinationCountryCode: searchParams.get("country") ?? undefined,
    studyCategory: searchParams.get("program") ?? undefined,
  });

  if (profileState.loading) {
    return <div className={styles.invalidPage} role="status">Loading your applicant profile…</div>;
  }

  return <ApplicantProfileFields
    key={`${searchParams.toString()}:${profileState.profile ? createProfileSearchParams(profileState.profile).toString() : "new"}`}
    initialProfile={profileState.profile}
  />;
}

function ApplicantProfileFields({ initialProfile }: { initialProfile: ApplicantProfile | null }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextLanguageId = useRef(2);

  const countryCode = searchParams.get("country")?.toUpperCase() || initialProfile?.destinationCountryCode || "";
  const selectedProgram = searchParams.get("program") || initialProfile?.studyCategory || "";
  const requestedDegreeLevel = searchParams.get("degree") ?? "";
  const requestedIntake = searchParams.get("intake") ?? "";
  const destination = getCountry(countryCode);
  const validProgram = programOptions.includes(selectedProgram);

  const [citizenship, setCitizenship] = useState(initialProfile?.citizenshipCountryCode ?? "");
  // The home page route form passes "Documents issued in" as educationCountry;
  // use it when there is no saved profile yet.
  const requestedEducationCountry = searchParams.get("educationCountry")?.toUpperCase() ?? "";
  const [educationCountry, setEducationCountry] = useState(
    initialProfile?.educationCountryCode ??
      (getCountry(requestedEducationCountry) ? requestedEducationCountry : ""),
  );
  const [currentResidenceStatus, setCurrentResidenceStatus] =
    useState<CurrentResidenceStatus | "">(initialProfile?.currentResidenceStatus ?? "");
  const [educationStatus, setEducationStatus] =
    useState<EducationStatus>(initialProfile?.educationStatus ?? "final-year");
  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>(() =>
    isDegreeLevel(requestedDegreeLevel)
      ? requestedDegreeLevel
      : initialProfile?.degreeLevel ?? "bachelor",
  );
  const [intake, setIntake] = useState<StudyIntake>(() =>
    isStudyIntake(requestedIntake) ? requestedIntake : initialProfile?.intake ?? "2027/28",
  );
  const [gradeScale, setGradeScale] =
    useState<GradeScale>(initialProfile?.gradeScale ?? "other");
  const [average, setAverage] = useState(initialProfile?.penultimateYearAverage?.toString() ?? "");
  const [languages, setLanguages] = useState<LanguageRow[]>(() => initialProfile
    ? initialProfile.languages.map((language, index) => ({ ...language, id: `saved-language-${index}` }))
    : [
    {
      id: "language-1",
      code: "en",
      level: "B2",
      willingToStudyIn: true,
      proof: "none",
    },
  ]);
  const [waiverEvidence, setWaiverEvidence] = useState<
    Set<WaiverEvidence>
  >(() => new Set(initialProfile?.waiverEvidence ?? []));
  const [error, setError] = useState("");
  // Quick check by default; the full form when asked for (?full=1) or when
  // an existing profile is being edited from the address.
  const [mode, setMode] = useState<"quick" | "full">(() =>
    searchParams.get("full") === "1" || parseApplicantProfile(searchParams) ? "full" : "quick",
  );
  const quickCandidates = quickStudyLanguageCodes(countryCode);
  const [quickLanguages, setQuickLanguages] = useState<Record<string, CefrLevel>>(() => {
    const saved = (initialProfile?.languages ?? []).filter(
      (language) => language.willingToStudyIn && quickCandidates.includes(language.code),
    );
    return saved.length
      ? Object.fromEntries(saved.map((language) => [language.code, language.level]))
      : { en: "B2" };
  });

  if (!destination || !validProgram) {
    return (
      <div className={styles.invalidPage}>
        <GraduationCap size={34} aria-hidden="true" />
        <h1>Choose your route first</h1>
        <p>Select a destination and study field before building your profile.</p>
        <Link href="/explore">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Explore
        </Link>
      </div>
    );
  }

  function updateLanguage(
    id: string,
    patch: Partial<ApplicantLanguage>,
  ) {
    setLanguages((current) =>
      current.map((language) =>
        language.id === id ? { ...language, ...patch } : language,
      ),
    );
  }

  function addLanguage() {
    const id = `language-${nextLanguageId.current}`;
    nextLanguageId.current += 1;

    setLanguages((current) => [
      ...current,
      {
        id,
        code: "",
        level: "B1",
        willingToStudyIn: false,
        proof: "none",
      },
    ]);
  }

  function removeLanguage(id: string) {
    setLanguages((current) =>
      current.length === 1
        ? current
        : current.filter((language) => language.id !== id),
    );
  }

  function toggleWaiver(value: WaiverEvidence) {
    setWaiverEvidence((current) => {
      const next = new Set(current);

      if (next.has(value)) {
        next.delete(value);
      } else {
        next.add(value);
      }

      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitProfile(languages, currentResidenceStatus, false);
  }

  async function handleQuickSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!citizenship || !educationCountry) {
      setError("Select your citizenship and the country of your school.");
      return;
    }
    const chosen = quickCandidates.filter((code) => quickLanguages[code]);
    if (chosen.length === 0) {
      setError("Choose at least one language you could study in.");
      return;
    }
    // Languages from a saved full profile that the quick check does not ask
    // about are kept as they are.
    const kept = languages.filter(
      (language) => language.code && !quickCandidates.includes(language.code),
    );
    const quick: LanguageRow[] = chosen.map((code) => {
      const saved = languages.find((language) => language.code === code);
      return {
        id: `quick-${code}`,
        code,
        level: quickLanguages[code],
        willingToStudyIn: true,
        proof: saved?.proof ?? "none",
        ...(saved?.certificateName ? { certificateName: saved.certificateName } : {}),
      };
    });
    await submitProfile(
      [...quick, ...kept],
      quickResidenceStatus(citizenship, currentResidenceStatus),
      true,
    );
  }

  async function submitProfile(
    languages: LanguageRow[],
    currentResidenceStatus: CurrentResidenceStatus | "",
    quick: boolean,
  ) {
    setError("");

    const completeLanguages = languages.filter((language) => language.code);
    const uniqueLanguageCodes = new Set(
      completeLanguages.map((language) => language.code),
    );

    if (!citizenship || !educationCountry || !currentResidenceStatus) {
      setError(
        "Select your citizenship, education country, and current residence status.",
      );
      return;
    }

    const statusConflict = findResidenceStatusConflict(
      citizenship,
      currentResidenceStatus,
    );

    if (statusConflict) {
      setError(statusConflict);
      return;
    }

    if (completeLanguages.length === 0) {
      setError("Add at least one language you know.");
      return;
    }

    if (uniqueLanguageCodes.size !== completeLanguages.length) {
      setError("Each language should appear only once.");
      return;
    }

    const numericAverage = average ? Number(average) : undefined;

    if (
      numericAverage !== undefined &&
      (!Number.isFinite(numericAverage) || numericAverage <= 0 ||
        (gradeScale === "slovak-1-5" && (numericAverage < 1 || numericAverage > 5)))
    ) {
      setError("Enter a valid grade average (1–5 on the Slovak scale) or leave it blank.");
      return;
    }

    const profile: ApplicantProfile = {
      destinationCountryCode: countryCode,
      studyCategory: selectedProgram,
      degreeLevel,
      intake,
      citizenshipCountryCode: citizenship,
      educationCountryCode: educationCountry,
      currentResidenceStatus,
      educationStatus,
      gradeScale,
      penultimateYearAverage: numericAverage,
      languages: completeLanguages.map((language) => ({
        code: language.code,
        level: language.level,
        willingToStudyIn: language.willingToStudyIn,
        proof: language.proof,
        // The name field is only shown for certificates; drop a stale value
        // left over from switching proof type.
        ...(language.proof === "certificate" && language.certificateName?.trim()
          ? { certificateName: language.certificateName.trim() }
          : {}),
      })),
      waiverEvidence:
        degreeLevel === "bachelor" ? [...waiverEvidence] : [],
    };

    const profileParams = createProfileSearchParams(profile);

    if (isSupabaseConfigured()) {
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          await saveApplicantProfile(supabase, user.id, profile);
        }
      } catch {
        setError("We could not save your profile. Please try again.");
        return;
      }
    }

    if (quick) profileParams.set("quick", "1");
    router.push(`/route/universities?${profileParams.toString()}`);
  }

  if (mode === "quick") {
    return (
      <div className={styles.page}>
        <header className={`${styles.hero} ${styles.quickHero}`}>
          <div>
            <p className={styles.eyebrow}>QUICK CHECK · ABOUT A MINUTE</p>
            <h1>
              A few questions, then your <span>universities.</span>
            </h1>
            <p>
              Enough to show which programmes fit and what you still need.
              Grades, certificates and other languages can wait for the full
              profile.
            </p>
          </div>

          <aside className={styles.routeSummary}>
            <Image src={flagSrc(countryCode)} alt="" width={42} height={30} unoptimized />
            <div>
              <small>YOUR SEARCH</small>
              <strong>{destination.name}</strong>
              <span>{selectedProgram}</span>
            </div>
          </aside>
        </header>

        <form className={styles.form} onSubmit={handleQuickSubmit}>
          <section className={`${styles.section} ${styles.quickSection}`}>
            <div className={styles.fieldGrid}>
              <CountryPicker
                label="Your citizenship"
                value={citizenship}
                options={citizenshipCountryOptions}
                placeholder="Select citizenship"
                onChange={setCitizenship}
              />
              <CountryPicker
                label={degreeLevel === "master" ? "Where you studied for your bachelor's" : "Where you go or went to school"}
                value={educationCountry}
                options={countryOptions}
                placeholder="Select country"
                onChange={setEducationCountry}
              />
            </div>
            <PassportWarning citizenship={citizenship} destination={countryCode} residenceStatus={quickResidenceStatus(citizenship, currentResidenceStatus)} />

            <fieldset className={styles.quickChoice}>
              <legend>What do you want to study for?</legend>
              <div className={styles.quickPills}>
                {degreeLevels.map((level) => (
                  <label key={level} data-checked={degreeLevel === level ? "" : undefined}>
                    <input
                      type="radio"
                      name="quick-degree"
                      checked={degreeLevel === level}
                      onChange={() => setDegreeLevel(level)}
                    />
                    {formatDegreeLevel(level)}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className={styles.quickChoice}>
              <legend>{degreeLevel === "master" ? "Your bachelor's degree" : "Your school"}</legend>
              <div className={styles.quickPills}>
                {(
                  [
                    ["completed", degreeLevel === "master" ? "Already finished" : "Already graduated"],
                    ["final-year", "In the final year"],
                    ["earlier-year", "Not yet in the final year"],
                  ] as Array<[EducationStatus, string]>
                ).map(([value, label]) => (
                  <label key={value} data-checked={educationStatus === value ? "" : undefined}>
                    <input
                      type="radio"
                      name="quick-education"
                      checked={educationStatus === value}
                      onChange={() => setEducationStatus(value)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className={styles.quickChoice}>
              <legend>Which language could you study in?</legend>
              <p className={styles.quickHint}>Pick one or more, then your level.</p>
              <div className={styles.quickPills}>
                {quickCandidates.map((code) => (
                  <label key={code} data-checked={quickLanguages[code] ? "" : undefined}>
                    <input
                      type="checkbox"
                      checked={Boolean(quickLanguages[code])}
                      onChange={() =>
                        setQuickLanguages((current) => {
                          const next = { ...current };
                          if (next[code]) delete next[code];
                          else next[code] = "B2";
                          return next;
                        })
                      }
                    />
                    {languageOptions.find((option) => option.code === code)?.name ?? code.toUpperCase()}
                  </label>
                ))}
              </div>
              {quickCandidates
                .filter((code) => quickLanguages[code])
                .map((code) => {
                  const name = languageOptions.find((option) => option.code === code)?.name ?? code.toUpperCase();
                  return (
                    <fieldset className={styles.quickLevel} key={code}>
                      <legend>Your level in {name}</legend>
                      <div className={styles.quickPills}>
                        {quickLevels.map((level) => (
                          <label key={level.value} data-checked={quickLanguages[code] === level.value ? "" : undefined}>
                            <input
                              type="radio"
                              name={`quick-level-${code}`}
                              checked={quickLanguages[code] === level.value}
                              onChange={() =>
                                setQuickLanguages((current) => ({ ...current, [code]: level.value }))
                              }
                            />
                            {level.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
            </fieldset>
          </section>

          <footer className={styles.submitDock}>
            <div>
              <ShieldCheck size={21} aria-hidden="true" />
              <p>
                <strong>Want an exact check?</strong>
                <span>
                  Add grades, certificates and every language you know in the{" "}
                  <button type="button" className={styles.quickSwitch} onClick={() => { setError(""); setMode("full"); }}>
                    full profile
                  </button>
                  .
                </span>
              </p>
            </div>

            <button type="submit">
              Show my universities
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </footer>

          {error && (
            <p className={styles.formError} role="alert">
              {error}
            </p>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <nav className={styles.breadcrumb}>
        <Link href="/explore">
          <ArrowLeft size={16} aria-hidden="true" />
          Change destination
        </Link>
        <span>/</span>
        <strong>Applicant profile</strong>
      </nav>

      <header className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>MATCHING PROFILE · STEP 2 OF 3</p>
          <h1>
            Tell us what you already <span>bring.</span>
          </h1>
          <p>
            We use your education, every language you know, and available
            evidence to explain which admission route fits — without hiding
            missing requirements behind a percentage.
          </p>
        </div>

        <aside className={styles.routeSummary}>
          <Image
            src={flagSrc(countryCode)}
            alt=""
            width={42}
            height={30}
            unoptimized
          />
          <div>
            <small>YOUR SEARCH</small>
            <strong>{destination.name}</strong>
            <span>
              {selectedProgram} · {formatDegreeLevel(degreeLevel)} · {intake}
            </span>
          </div>
        </aside>
      </header>

      <form className={styles.form} onSubmit={handleSubmit}>
        <section className={styles.section}>
          <header className={styles.sectionHeader}>
            <span className={styles.sectionIcon}>
              <UserRound size={21} aria-hidden="true" />
            </span>
            <div>
              <small>01 · BACKGROUND</small>
              <h2>Your education route</h2>
              <p>
                Citizenship and where you earned your qualifying education can
                change recognition and language-proof rules.
              </p>
            </div>
          </header>

          <div className={styles.fieldGrid}>
            <CountryPicker
              label="Citizenship"
              value={citizenship}
              options={citizenshipCountryOptions}
              placeholder="Select citizenship"
              onChange={setCitizenship}
            />
            <PassportWarning citizenship={citizenship} destination={countryCode} residenceStatus={currentResidenceStatus} />

            <CountryPicker
              label={
                degreeLevel === "master"
                  ? "Country of bachelor's education"
                  : "Country of secondary education"
              }
              value={educationCountry}
              options={countryOptions}
              placeholder="Select education country"
              onChange={setEducationCountry}
            />

            <label className={styles.field}>
              <span>Degree level</span>
              <select
                value={degreeLevel}
                onChange={(event) =>
                  setDegreeLevel(event.target.value as DegreeLevel)
                }
              >
                {degreeLevels.map((level) => (
                  <option key={level} value={level}>
                    {formatDegreeLevel(level)} degree
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span>Target intake</span>
              <select
                value={intake}
                onChange={(event) =>
                  setIntake(event.target.value as StudyIntake)
                }
              >
                {studyIntakes.map((option) => (
                  <option key={option} value={option}>
                    Academic year {option}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span>Passport and current residence status</span>
              <select
                value={currentResidenceStatus}
                onChange={(event) =>
                  setCurrentResidenceStatus(
                    event.target.value as CurrentResidenceStatus | "",
                  )
                }
                required
              >
                <option value="">Select current residence status</option>
                <option value="eu-eea-swiss-passport">
                  {getResidenceStatusLabel(
                    "eu-eea-swiss-passport",
                    destination.name,
                  )}
                </option>
                <option value="non-eu-passport-no-residence">
                  {getResidenceStatusLabel(
                    "non-eu-passport-no-residence",
                    destination.name,
                  )}
                </option>
                <option value="destination-study-residence">
                  {getResidenceStatusLabel(
                    "destination-study-residence",
                    destination.name,
                  )}
                </option>
                <option value="destination-residence">
                  {getResidenceStatusLabel(
                    "destination-residence",
                    destination.name,
                  )}
                </option>
                <option value="destination-permanent-residence">
                  {getResidenceStatusLabel(
                    "destination-permanent-residence",
                    destination.name,
                  )}
                </option>
                <option value="other-eu-residence">
                  {getResidenceStatusLabel(
                    "other-eu-residence",
                    destination.name,
                  )}
                </option>
                <option value="destination-national-visa">
                  {getResidenceStatusLabel(
                    "destination-national-visa",
                    destination.name,
                  )}
                </option>
                <option value="visa-free-entry">
                  {getResidenceStatusLabel(
                    "visa-free-entry",
                    destination.name,
                  )}
                </option>
                <option value="temporary-protection">
                  {getResidenceStatusLabel(
                    "temporary-protection",
                    destination.name,
                  )}
                </option>
                <option value="other">
                  {getResidenceStatusLabel("other", destination.name)}
                </option>
              </select>
            </label>

            <label className={styles.field}>
              <span>
                {degreeLevel === "master"
                  ? "Bachelor's degree status"
                  : "Secondary-school status"}
              </span>
              <select
                value={educationStatus}
                onChange={(event) =>
                  setEducationStatus(event.target.value as EducationStatus)
                }
              >
                <option value="completed">
                  {degreeLevel === "master"
                    ? "Bachelor's degree completed"
                    : "Already graduated"}
                </option>
                <option value="final-year">
                  {degreeLevel === "master"
                    ? "In the final year of my bachelor's"
                    : "In my final year"}
                </option>
                <option value="earlier-year">
                  {degreeLevel === "master"
                    ? "Earlier in my bachelor's degree"
                    : "Not yet in my final year"}
                </option>
              </select>
            </label>
          </div>

          <p className={styles.routeDataNote}>
            Level and intake are matched exactly. When no verified programme
            exists for that route yet, DocRoute keeps it unverified instead of
            reusing requirements from another degree or year.
          </p>
        </section>

        <section className={styles.section}>
          <header className={styles.sectionHeader}>
            <span className={styles.sectionIcon}>
              <Languages size={21} aria-hidden="true" />
            </span>
            <div>
              <small>02 · LANGUAGES</small>
              <h2>Add every language you know</h2>
              <p>
                This is not only the language of instruction. Add all known
                languages, your current level, proof, and whether you would
                actually study in that language.
              </p>
            </div>
          </header>

          <div className={styles.languageList}>
            {languages.map((language, index) => (
              <article className={styles.languageCard} key={language.id}>
                <div className={styles.languageNumber}>
                  {String(index + 1).padStart(2, "0")}
                </div>

                <label className={styles.field}>
                  <span>Language</span>
                  <select
                    value={language.code}
                    onChange={(event) =>
                      updateLanguage(language.id, {
                        code: event.target.value,
                        ...(language.proof === "uniza-test" ? { proof: "none" as const } : {}),
                      })
                    }
                    required
                  >
                    <option value="">Choose language</option>
                    {languageOptions.map((option) => (
                      <option key={option.code} value={option.code}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={styles.field}>
                  <span>Current level</span>
                  <select
                    value={language.level}
                    onChange={(event) =>
                      updateLanguage(language.id, {
                        level: event.target.value as CefrLevel,
                      })
                    }
                  >
                    <option value="A1">A1 · Beginner</option>
                    <option value="A2">A2 · Elementary</option>
                    <option value="B1">B1 · Intermediate</option>
                    <option value="B2">B2 · Upper intermediate</option>
                    <option value="C1">C1 · Advanced</option>
                    <option value="C2">C2 · Proficient</option>
                    <option value="native">Native</option>
                  </select>
                </label>

                <label className={styles.field}>
                  <span>Proof</span>
                  <select
                    value={language.proof}
                    onChange={(event) =>
                      updateLanguage(language.id, {
                        proof: event.target.value as ApplicantLanguage["proof"],
                      })
                    }
                  >
                    <option value="none">No proof yet</option>
                    <option value="school">School record</option>
                    <option value="certificate">Certificate or test</option>
                    {language.code === "sk" && (
                      <option value="uniza-test">UNIZA Slovak test · B1+ · grade A, B or C</option>
                    )}
                  </select>
                </label>

                {language.proof === "certificate" && (
                  <label className={styles.field}>
                    <span>Certificate name</span>
                    <input
                      type="text"
                      value={language.certificateName ?? ""}
                      placeholder="e.g. IELTS, UNIZA test"
                      onChange={(event) =>
                        updateLanguage(language.id, {
                          certificateName: event.target.value,
                        })
                      }
                    />
                  </label>
                )}

                <label className={styles.studyToggle}>
                  <input
                    type="checkbox"
                    checked={language.willingToStudyIn}
                    onChange={(event) =>
                      updateLanguage(language.id, {
                        willingToStudyIn: event.target.checked,
                      })
                    }
                  />
                  <span className={styles.toggleMark}>
                    <Check size={13} aria-hidden="true" />
                  </span>
                  I am willing to study in this language
                </label>

                <button
                  type="button"
                  className={styles.removeLanguage}
                  aria-label={`Remove language ${index + 1}`}
                  disabled={languages.length === 1}
                  onClick={() => removeLanguage(language.id)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>

          <button
            type="button"
            className={styles.addLanguage}
            onClick={addLanguage}
          >
            <Plus size={17} aria-hidden="true" />
            Add another language
          </button>
        </section>

        <section className={styles.section}>
          <header className={styles.sectionHeader}>
            <span className={styles.sectionIcon}>
              <FileCheck2 size={21} aria-hidden="true" />
            </span>
            <div>
              <small>03 · ACADEMIC EVIDENCE</small>
              <h2>
                {degreeLevel === "master"
                  ? "Add your current academic context"
                  : "What can support your application?"}
              </h2>
              <p>
                {degreeLevel === "master"
                  ? "Master's evidence is programme-specific. We only request a document after verifying the official programme rule."
                  : "Optional. We only use an item when an official university rule confirms what it changes."}
              </p>
            </div>
          </header>

          <div className={styles.gradeRow}>
            <label className={styles.field}>
              <span>Grade scale</span>
              <select
                value={gradeScale}
                onChange={(event) =>
                  setGradeScale(event.target.value as GradeScale)
                }
              >
                <option value="other">Another national scale</option>
                <option value="slovak-1-5">Slovak 1–5 scale</option>
              </select>
            </label>

            <label className={styles.field}>
              <span>
                {degreeLevel === "master"
                  ? "Current bachelor's average (optional)"
                  : "Penultimate-year average (optional)"}
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={gradeScale === "slovak-1-5" ? "1" : "0.01"}
                max={gradeScale === "slovak-1-5" ? "5" : undefined}
                step="0.01"
                value={average}
                placeholder={
                  gradeScale === "slovak-1-5" ? "e.g. 1.65" : "Your average"
                }
                onChange={(event) => setAverage(event.target.value)}
              />
            </label>
          </div>

          {gradeScale === "other" && average && (
            <p className={styles.scaleNotice}>
              We will not convert a foreign grade scale automatically. It is
              stored as context and marked for official review.
            </p>
          )}

          {degreeLevel === "bachelor" ? (
            <>
            {waiverEvidence.has("math-matura") || waiverEvidence.has("olympiad") ? (
              <div>
                <p className={styles.scaleNotice}>
                  Your older evidence needs clarification. Re-select a qualifying result below;
                  a completed maths exam or unspecified competition alone does not confirm a waiver.
                </p>
                <button type="button" className={styles.addLanguage} onClick={() => {
                  setWaiverEvidence((current) => {
                    const next = new Set(current);
                    next.delete("math-matura");
                    next.delete("olympiad");
                    return next;
                  });
                }}>Remove unspecified older evidence</button>
              </div>
            ) : null}
            <div className={styles.waiverGrid}>
              {waiverOptions
                .filter((option) => option.countryCode === countryCode)
                .map((option) => {
                const checked = waiverEvidence.has(option.value);

                return (
                  <label
                    key={option.value}
                    className={`${styles.evidenceCard} ${
                      checked ? styles.evidenceSelected : ""
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        toggleWaiver(option.value);
                        if (option.value === "math-matura-60" || option.value === "regional-olympiad") {
                          setWaiverEvidence((current) => {
                            const next = new Set(current);
                            next.delete(option.value === "math-matura-60" ? "math-matura" : "olympiad");
                            return next;
                          });
                        }
                      }}
                    />
                    <span className={styles.evidenceCheck}>
                      <Check size={13} aria-hidden="true" />
                    </span>
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </span>
                  </label>
                );
              })}
            </div>
            </>
          ) : (
            <div className={styles.masterEvidenceNotice}>
              <GraduationCap size={19} aria-hidden="true" />
              <p>
                <strong>Undergraduate waiver options are hidden.</strong>
                <span>
                  Transcript, completed credits, prerequisite subjects and
                  portfolio requirements will appear only for a verified
                  master&apos;s programme.
                </span>
              </p>
            </div>
          )}
        </section>

        <footer className={styles.submitDock}>
          <div>
            <ShieldCheck size={21} aria-hidden="true" />
            <p>
              <strong>Evidence-first matching</strong>
              <span>
                We show conditions and missing information — never a made-up
                match percentage.
              </span>
            </p>
          </div>

          <button type="submit">
            Build my university matches
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </footer>

        {error && (
          <p className={styles.formError} role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
