import fs from "node:fs";
const here = (path) => new URL(path, import.meta.url);
const spoken = JSON.parse(fs.readFileSync(here("lines.json"), "utf8"));
const src = fs.readFileSync(here("../../src/components/Logo.tsx"), "utf8");
const get = (n) => {
  const m = new RegExp(`${n}\\s*=\\s*\\n?\\s*["'\`]([^"'\`]+)["'\`]`).exec(src);
  if (!m) throw n;
  return m[1];
};
const logo = `<svg width="92" height="92" viewBox="0 0 100 100"><path d="${get("logoRingPath")}" fill="none" stroke="#14181b" stroke-width="5.5" stroke-linecap="round"/><path d="${get("logoEuropePath")}" fill="#c4421e"/><path d="${get("logoSwooshPath")}" fill="#c4421e"/><path d="${get("logoPlanePath")}" transform="${get("logoPlaneTransform")}" fill="#14181b"/></svg>`;
const base = (id) => (id.endsWith("-ru") ? "ru" : "en");
export const films = Object.keys(spoken);
export function config(id) {
  if (!spoken[id]) throw new Error(`No film "${id}". Choose: ${films.join(", ")}`);
  const lang = base(id);
  const v = variants[id];
  const c = board(id, lang);
  return v ? { ...c, ...v, rows: [v.row, ...c.rows.filter((r) => r.a !== v.row.a)].slice(0, 6) } : c;
}
// The other films of the series: same board, another passenger.
const variants = {
  "late-en": {
    row: { a: "Vietnam → Czechia", b: "5 Dec", p: "family, via the embassy", q: "too late", late: true },
    from: "Vietnam",
    to: "Czechia",
    headSize: 122,
    sub: "Family, 1 September 2027",
    stops: [
      { d: "5 Dec<br>2026", t: "The last day<br>has passed", two: true, x: "for a move on<br>1 September 2027" },
      { d: "270 days", t: "The longest<br>decision", two: true, x: "for a family permit,<br>through an embassy" },
      { d: "by 4 Feb", t: "Papers at<br>the embassy", two: true, x: "and plan for<br>1 November 2027" },
    ],
    arrD: "1 Nov",
    arrT: "You move",
    year: "2027",
    yearFrom: "2027",
    small:
      "Example for a Vietnamese passport and a family permit in Czechia. The longest processing time was checked on 30 October 2026 on the website of the Czech Ministry of the Interior. The Ministry decides and may answer sooner.",
  },
  "nigeria-en": {
    row: { a: "Nigeria → Czechia", b: "3 Jul", p: "study", q: "2027" },
    from: "Nigeria",
    to: "Czechia",
    headSize: 126,
    sub: "Study, 1 September 2027",
    stops: [
      {
        d: "28 Feb –<br>30 Apr",
        t: "Apply to<br>a university",
        two: true,
        x: "each faculty has<br>its own last day",
      },
      { d: "before<br>3 July", t: "Legalise<br>your papers", two: true, x: "an apostille<br>is not enough" },
      { d: "by 3 July", t: "Papers at<br>the embassy", two: true, x: "a decision takes<br>up to 60 days" },
    ],
    small:
      "Example for a Nigerian passport and study in Czechia. Rules checked on 28 October 2026 on the information portal of the Czech Ministry of the Interior. Universities and authorities make every decision.",
  },
  "late-ru": {
    row: { a: "Казахстан → Чехия", b: "5 дек", p: "семья, через посольство", q: "уже поздно", late: true },
    from: "Казахстан",
    to: "Чехия",
    headSize: 122,
    sub: "Семья, 1 сентября 2027",
    stops: [
      { d: "5 дек<br>2026", t: "Последний<br>день прошёл", two: true, x: "для переезда<br>1 сентября 2027" },
      { d: "270 дней", t: "Самый долгий<br>ответ", two: true, x: "ВНЖ для семьи,<br>через посольство" },
      { d: "до 4 фев", t: "Документы<br>в посольство", two: true, x: "и планируйте<br>1 ноября 2027" },
    ],
    arrD: "1 нояб",
    arrT: "Переезд",
    year: "2027",
    yearFrom: "2027",
    small:
      "Пример для паспорта Казахстана и ВНЖ для семьи в Чехии. Самый долгий срок проверен 30 октября 2026 на сайте МВД Чехии. Решает министерство, оно может ответить раньше.",
  },
  "work-ru": {
    row: { a: "Узбекистан → Словакия", b: "3 июл", p: "работа", q: "2027" },
    from: "Узбекистан",
    to: "Словакия",
    headSize: 102,
    sub: "Работа, 1 сентября 2027",
    stops: [
      { d: "до 7 июня", t: "Работодатель<br>и вакансия", two: true, x: "минимум за 20 рабочих<br>дней до запроса" },
      { d: "с 4 апреля", t: "Справка<br>о несудимости", two: true, x: "раньше нельзя: устареет" },
      { d: "до 3 июля", t: "Документы<br>в посольство", two: true, x: "решение до 60 дней" },
    ],
    year: "2027",
    yearFrom: "2027",
    small:
      "Пример для паспорта Узбекистана и работы в Словакии. Правила проверены 23 октября 2026 на странице IOM Словакия. Решения принимают ведомства.",
  },
};
function board(id, lang) {
  const d = spoken[id].seconds;
  const gap = 0.3;
  const at = [];
  let t = 0.95;
  d.forEach((x, i) => {
    at[i] = t;
    t += x + (i === 1 ? 0.42 : i === 5 ? 0.45 : gap);
  });
  const cue = {
    open: at[1] - 0.15,
    stop: [at[1] + 1.7, at[3] - 0.05, at[4] - 0.05],
    band: at[5] - 0.75,
    late: at[5] + 0.55,
    end: at[6] - 0.35,
  };
  const total = at[6] + d[6] + 1.9;
  const common = { lang, cue, at, total, logo, year: "2028", yearFrom: "2027" };
  if (lang === "ru")
    return {
      ...common,
      alphabet: "абвгдежзиклмнопрстуфхцчшыэюя",
      boardTitle: "Последний день<br>подать документы",
      boardSub: "чтобы жить в Европе 1 сентября 2027",
      rows: [
        { a: "Казахстан → Словакия", b: "3 июн", p: "учёба", q: "2027" },
        { a: "Украина → Чехия", b: "3 июл", p: "учёба", q: "2027" },
        { a: "Грузия → Словакия", b: "3 июл", p: "работа", q: "2027" },
        { a: "Турция → Чехия", b: "4 мая", p: "бизнес", q: "2027" },
        { a: "Узбекистан → Словакия", b: "3 июн", p: "семья", q: "2027" },
        { a: "Вьетнам → Чехия", b: "5 дек", p: "семья, через посольство", q: "уже поздно", late: true },
      ],
      from: "Казахстан",
      to: "Словакия",
      headSize: 108,
      sub: "Учёба, 1 сентября 2027",
      stops: [
        {
          d: "21 февр –<br>31 мар",
          t: "Заявление<br>в университет",
          two: true,
          x: "у каждого факультета<br>свой последний день",
        },
        { d: "с 5 марта", t: "Справка<br>о несудимости", two: true, x: "раньше нельзя: устареет" },
        { d: "до 3 июня", t: "Документы<br>в посольство", two: true, x: "решение до 90 дней" },
      ],
      arrD: "1 сент",
      arrT: "Переезд",
      endTitle: "В Европу<br>по расписанию",
      endSize: 164,
      endRule: 650,
      endText: "Паспорт, страна, дата — и у каждого документа есть свой день.",
      endFree: "Бесплатно, без аккаунта",
      small:
        "Пример для паспорта Казахстана и учёбы в Словакии. Правила проверены 23 октября 2026 на странице IOM Словакия. Решения принимают университеты и ведомства.",
    };
  return {
    ...common,
    alphabet: "abcdefghijklmnoprstuvwxyz",
    boardTitle: "Last day to file<br>your papers",
    boardSub: "to live in Europe on 1 September 2027",
    rows: [
      { a: "India → Slovakia", b: "3 Jun", p: "study", q: "2027" },
      { a: "Nigeria → Czechia", b: "3 Jul", p: "study", q: "2027" },
      { a: "Philippines → Czechia", b: "3 Jun", p: "work", q: "2027" },
      { a: "Türkiye → Czechia", b: "4 May", p: "business", q: "2027" },
      { a: "Georgia → Slovakia", b: "3 Jul", p: "work", q: "2027" },
      { a: "Vietnam → Czechia", b: "5 Dec", p: "family, via the embassy", q: "too late", late: true },
    ],
    from: "India",
    to: "Slovakia",
    headSize: 128,
    sub: "Study, 1 September 2027",
    stops: [
      {
        d: "21 Feb –<br>31 Mar",
        t: "Apply to<br>a university",
        two: true,
        x: "each faculty has<br>its own last day",
      },
      { d: "from<br>5 March", t: "Criminal<br>record", two: true, x: "not earlier: it expires" },
      { d: "by 3 June", t: "Papers at<br>the embassy", two: true, x: "a decision takes<br>up to 90 days" },
    ],
    arrD: "1 Sep",
    arrT: "You move",
    endTitle: "Move to Europe<br>on time",
    endSize: 168,
    endRule: 660,
    endText: "Passport, country, date: you get the day for every document.",
    endFree: "Free, without an account",
    small:
      "Example for an Indian passport and study in Slovakia. Rules checked on 23 October 2026 on the page of IOM Slovakia. Universities and authorities make every decision.",
  };
}
