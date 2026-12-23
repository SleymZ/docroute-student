// Pictures for posts: node marketing/station/pictures.mjs  → out/<name>-<feed|story|link>-<ru|en>.png
import fs from "node:fs";
import { fileURLToPath } from "node:url";

import { open } from "./chrome.mjs";

const here = (path) => new URL(path, import.meta.url);
const src = fs.readFileSync(here("../../src/components/Logo.tsx"), "utf8");
const get = (n) => new RegExp(`${n}\\s*=\\s*\\n?\\s*["'\`]([^"'\`]+)["'\`]`).exec(src)[1];
const logo = (ink, red, s) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 100 100"><path d="${get("logoRingPath")}" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round"/><path d="${get("logoEuropePath")}" fill="${red}"/><path d="${get("logoSwooshPath")}" fill="${red}"/><path d="${get("logoPlanePath")}" transform="${get("logoPlaneTransform")}" fill="${ink}"/></svg>`;
const Y = "#ffd43b",
  I = "#14181b",
  R = "#c4421e";
const css =
  fs
    .readFileSync(here("board.html"), "utf8")
    .match(/@font-face[^}]+}/g)
    .join("\n") +
  `*{margin:0;box-sizing:border-box}body{font-family:Inter;overflow:hidden}.sign{font-family:Sofia;font-weight:800;line-height:.96;letter-spacing:-.005em}.page{position:relative;display:flex;flex-direction:column}.foot{display:flex;align-items:center;justify-content:space-between;gap:24px}.brand{display:flex;align-items:center;gap:.35em;font-weight:800}`;
const F = { feed: [1080, 1350, 64, 64], story: [1080, 1920, 72, 250], link: [1200, 628, 48, 40] };
const foot = (dark, f, note) => {
  const ink = dark ? "#fff" : I,
    red = dark ? "#ff795f" : R,
    s = f === "link" ? 32 : 44;
  return `<div class="foot" style="font-size:${s}px;color:${ink}"><div class="brand">${logo(ink, red, s * 1.75)}<span>docroute.app</span></div><div style="font-size:${s * 0.62}px;font-weight:600;text-align:right;line-height:1.3;white-space:nowrap">${note}</div></div>`;
};
const rule = (h = 12, c = I) => `<div style="height:${h}px;background:${c};flex:none"></div>`;
const T = {
  ru: {
    free: "Бесплатно,<br>без аккаунта",
    close: {
      h: "Первые сроки подачи",
      s: "Осень 2027, программы на английском",
      rows: [
        ["15 янв", "TU Delft", "информатика"],
        ["15 янв", "Erasmus Rotterdam", "экономика"],
        ["1 февр", "Constructor Bremen", "информатика, ранний приём"],
        ["21 февр", "Comenius Bratislava", "медицина, мартовский тур"],
        ["28 февр", "Comenius Martin", "медицина, мартовский тур"],
      ],
      n: "Сроки со страниц университетов,<br>проверено в ноябре 2026",
    },
    trap: {
      h: "Взял справку<br>в январе. В июне<br>её не примут.",
      hl: "Взял справку в январе. В июне её не примут.",
      a: ["15 янв", "справка о несудимости"],
      b: ["3 июня", "подача на ВНЖ в Словакии"],
      d: "139 дней",
      m: "а можно не больше 90",
      x: "Заказывай с 5 марта: к 3 июня справке будет ровно 90 дней.",
      n: "Правило: IOM Словакия,<br>проверено 23.10.2026",
    },
    wait: {
      h: "Сколько ждать ответа по ВНЖ",
      rows: [
        ["Словакия, работа", 60],
        ["Чехия, учёба", 60],
        ["Словакия, учёба", 90],
        ["Чехия, работа", 90],
        ["Чехия, бизнес", 120],
        ["Чехия, семья", 270],
      ],
      u: ["дней", "дней"],
      x: "Подавай документы хотя бы за столько дней до переезда.",
      n: "Самый долгий официальный срок,<br>проверено в октябре 2026",
    },
    plan: {
      from: "Казахстан",
      to: "Словакия",
      s: "Учёба, 1 сентября 2027",
      rows: [
        ["21 февр – 31 мар", "Заявление в университет"],
        ["с 5 марта", "Справка о несудимости"],
        ["до 3 июня", "Апостиль и перевод"],
        ["до 3 июня", "Подача на ВНЖ"],
        ["1 сент", "Переезд"],
        ["до 6 сент", "Сообщить о приезде"],
      ],
      x: "А какое расписание у твоего паспорта?",
    },
  },
  en: {
    free: "Free,<br>no account",
    close: {
      h: "First application deadlines",
      s: "Autumn 2027, taught in English",
      rows: [
        ["15 Jan", "TU Delft", "computer science"],
        ["15 Jan", "Erasmus Rotterdam", "economics"],
        ["1 Feb", "Constructor Bremen", "computer science, early round"],
        ["21 Feb", "Comenius Bratislava", "medicine, March round"],
        ["28 Feb", "Comenius Martin", "medicine, March round"],
      ],
      n: "From the universities' own pages,<br>checked in November 2026",
    },
    trap: {
      h: "Criminal record<br>in January. Refused<br>in June.",
      hl: "Criminal record in January. Refused in June.",
      a: ["15 Jan", "criminal record issued"],
      b: ["3 June", "residence application, Slovakia"],
      d: "139 days",
      m: "and the limit is 90",
      x: "Order it from 5 March: on 3 June it is exactly 90 days old.",
      n: "Rule: IOM Slovakia,<br>checked 23 Oct 2026",
    },
    wait: {
      h: "How long you wait for a residence permit",
      rows: [
        ["Slovakia, work", 60],
        ["Czechia, study", 60],
        ["Slovakia, study", 90],
        ["Czechia, work", 90],
        ["Czechia, business", 120],
        ["Czechia, family", 270],
      ],
      u: ["days", "days"],
      x: "File at least that many days before you move.",
      n: "Longest official time,<br>checked in October 2026",
    },
    plan: {
      from: "India",
      to: "Slovakia",
      s: "Study, 1 September 2027",
      rows: [
        ["21 Feb – 31 Mar", "Apply to a university"],
        ["from 5 March", "Order the criminal record"],
        ["by 3 June", "Apostille and translation"],
        ["by 3 June", "Apply for residence"],
        ["1 Sep", "You move"],
        ["by 6 Sep", "Report your arrival"],
      ],
      x: "What does your passport's timetable say?",
    },
  },
};
function close(l, f) {
  const c = T[l].close,
    [W, H, px, py] = F[f],
    L = f === "link",
    rows = L ? c.rows.slice(0, 4) : c.rows;
  const h1 = L ? 74 : 124,
    rh = f === "story" ? 192 : L ? 82 : 150;
  return `<div class="page" style="width:${W}px;height:${H}px;padding:${py}px ${px}px;background:${I};color:#fff"><div class="sign" style="font-size:${h1}px">${c.h}</div><div style="font-size:${L ? 27 : 42}px;color:#c9d0d3;margin:${L ? 12 : 22}px 0 ${L ? 18 : 40}px">${c.s}</div>${rows.map((r, i) => `<div style="display:flex;align-items:center;height:${rh}px;border-top:2px solid #394146;gap:${L ? 26 : 40}px"><div class="sign" style="width:${L ? 158 : 252}px;font-size:${L ? 48 : 80}px;color:${i < 2 ? I : Y};${i < 2 ? `background:${Y};padding:${L ? "8px 12px 10px" : "14px 16px 18px"};border-radius:3px;` : ""}white-space:nowrap">${r[0]}</div><div><div class="sign" style="font-size:${L ? 44 : 70}px">${r[1]}</div><div style="font-size:${L ? 23 : 36}px;color:#c9d0d3;margin-top:${L ? 2 : 6}px">${r[2]}</div></div></div>`).join("")}<div style="flex:1"></div>${foot(true, f, c.n)}</div>`;
}
function trap(l, f) {
  const c = T[l].trap,
    [W, H, px, py] = F[f],
    L = f === "link",
    S = f === "story";
  const node = (d, t) =>
    `<div style="display:flex;align-items:center;gap:${L ? 22 : 34}px"><div style="width:${L ? 34 : 52}px;height:${L ? 34 : 52}px;border:${L ? 9 : 14}px solid ${R};border-radius:50%;flex:none;background:${Y}"></div><div class="sign" style="font-size:${L ? 60 : 108}px;white-space:nowrap">${d}</div><div style="font-size:${L ? 25 : 42}px;line-height:1.2;font-weight:500">${t}</div></div>`;
  return `<div class="page" style="width:${W}px;height:${H}px;padding:${py}px ${px}px;background:${Y};color:${I}"><div class="sign" style="font-size:${L ? 62 : S ? 132 : 124}px">${L ? c.hl : c.h}</div><div style="margin:${L ? 18 : 34}px 0 ${L ? 18 : 38}px">${rule(L ? 7 : 12)}</div>${L ? "" : node(...c.a)}
 ${L ? `<div class="sign" style="font-size:112px;color:${R};white-space:nowrap">${c.d}<span style="font-size:44px;color:${I};margin-left:24px;letter-spacing:0">${c.m}</span></div>` : `<div style="display:flex;gap:0;align-items:stretch;height:${S ? 420 : 278}px"><div style="width:14px;margin-left:19px;background:${R};flex:none"></div><div style="align-self:center;margin-left:53px"><div class="sign" style="font-size:${S ? 232 : 184}px;color:${R};white-space:nowrap">${c.d}</div><div style="font-size:48px;font-weight:700;margin-top:4px">${c.m}</div></div></div>${node(...c.b)}`}
 <div style="font-size:${L ? 29 : 46}px;line-height:1.3;font-weight:500;margin-top:${L ? 20 : 34}px">${c.x}</div><div style="flex:1"></div>${foot(false, f, c.n)}</div>`;
}
function wait(l, f) {
  const c = T[l].wait,
    [W, H, px, py] = F[f],
    L = f === "link",
    S = f === "story",
    rows = L ? c.rows.filter((_, i) => i !== 1 && i !== 3) : c.rows;
  const max = 270,
    bw = W - 2 * px - (L ? 330 : 0);
  return `<div class="page" style="width:${W}px;height:${H}px;padding:${py}px ${px}px;background:#fff;color:${I}"><div class="sign" style="font-size:${L ? 72 : S ? 128 : 116}px">${c.h}</div><div style="margin:${L ? 18 : 36}px 0 ${L ? 20 : 30}px">${rule(L ? 7 : 12)}</div>${rows.map((r) => (L ? `<div style="display:flex;align-items:center;height:66px"><div style="width:300px;font-size:28px;font-weight:500">${r[0]}</div><div style="height:38px;width:${((bw - 190) * r[1]) / max}px;background:${r[1] > 200 ? R : Y};border-radius:0 5px 5px 0"></div><div class="sign" style="font-size:44px;margin-left:16px;white-space:nowrap">${r[1]} ${c.u[0]}</div></div>` : `<div style="margin-bottom:${S ? 40 : 26}px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:${S ? 46 : 42}px;font-weight:500">${r[0]}</span><span class="sign" style="font-size:${S ? 78 : 68}px;white-space:nowrap">${r[1]} ${c.u[0]}</span></div><div style="height:${S ? 34 : 26}px;width:${(bw * r[1]) / max}px;background:${r[1] > 200 ? R : Y};border-radius:0 5px 5px 0;margin-top:6px"></div></div>`)).join("")}<div style="flex:1"></div>${L ? "" : `<div style="font-size:${S ? 46 : 40}px;line-height:1.3;font-weight:600;margin-bottom:${S ? 60 : 30}px">${c.x}</div>`}${foot(false, f, c.n)}</div>`;
}
function plan(l, f) {
  const c = T[l].plan,
    [W, H, px, py] = F[f],
    L = f === "link",
    S = f === "story",
    rows = L ? c.rows.slice(0, 5) : c.rows,
    wide = c.from.length + c.to.length;
  const rh = S ? 140 : L ? 62 : 114,
    hs = L ? 78 : Math.min(140, Math.floor((W - 2 * px - 150) / (wide * 0.455)));
  return `<div class="page" style="width:${W}px;height:${H}px;padding:${py}px ${px}px;background:${Y};color:${I}"><div style="display:flex;justify-content:space-between;align-items:flex-end"><div class="sign" style="font-size:${hs}px;display:flex;align-items:center;gap:.24em;white-space:nowrap"><span>${c.from}</span><svg width="${hs * 0.74}" height="${hs * 0.44}" viewBox="0 0 66 40"><path d="M0 20H58M40 4L58 20L40 36" fill="none" stroke="${R}" stroke-width="9"/></svg><span>${c.to}</span></div>${L ? `<div style="font-size:30px;font-weight:500;padding-bottom:6px">${c.s}</div>` : ""}</div>${L ? "" : `<div style="font-size:44px;font-weight:500;margin-top:14px">${c.s}</div>`}<div style="margin:${L ? 14 : 30}px 0 0">${rule(L ? 7 : 12)}</div><div style="position:relative">${rows
    .map((r, i) => {
      const a = i === 4;
      return `<div style="display:flex;align-items:center;height:${rh}px;${a ? `background:${I};color:${Y};margin:0 -${px}px;padding:0 ${px}px` : `border-bottom:2px solid rgba(20,24,27,.35)`}"><div class="sign" style="width:${L ? 300 : S ? 436 : 420}px;font-size:${L ? 40 : S ? 62 : 60}px;white-space:nowrap">${r[0]}</div><div style="position:relative;width:${L ? 28 : 40}px;height:${L ? 28 : 40}px;border:${L ? 7 : 10}px solid ${a ? Y : R};border-radius:50%;flex:none;margin-right:${L ? 24 : 26}px"></div><div class="sign" style="font-weight:${a ? 800 : 600};font-size:${L ? 40 : 54}px">${r[1]}</div></div>`;
    })
    .join(
      "",
    )}</div><div style="flex:1"></div>${L ? "" : `<div class="sign" style="font-size:${S ? 84 : 72}px;margin-bottom:${S ? 60 : 34}px">${c.x}</div>`}${foot(false, f, T[l].free)}</div>`;
}
const K = { close, trap, wait, plan };
const out = fileURLToPath(here("out/"));
fs.mkdirSync(out, { recursive: true });
const { browser, page } = await open(1080, 1350);
// A page of its own, so that the fonts next to it load.
const sheet = here("sheet.tmp.html");
for (const l of Object.keys(T))
  for (const [name, draw] of Object.entries(K))
    for (const [f, [width, height]] of Object.entries(F)) {
      fs.writeFileSync(
        sheet,
        `<!doctype html><html lang="${l}"><meta charset="utf-8"><title>${name}</title><style>${css}</style><body>${draw(l, f)}</body></html>`,
      );
      await page.setViewportSize({ width, height });
      await page.goto(sheet.href);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(80);
      const over = await page.evaluate(() => {
        const p = document.querySelector(".page");
        return [p.scrollHeight - p.clientHeight, p.scrollWidth - p.clientWidth];
      });
      if (over.some((x) => x > 0)) console.log("TEXT DOES NOT FIT", l, name, f, over);
      await page.screenshot({ path: `${out}${name}-${f}-${l}.png` });
    }
fs.rmSync(sheet);
await browser.close();
