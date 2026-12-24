// The welcome email sent once after someone creates a DocRoute account
// (owner request 2026-11-08). Plain HTML tables with inline styles, because
// email apps ignore style sheets. It looks like the site: the house at night
// with its lights on (public/email/house.jpg, made by design/house/pack.mjs),
// then plain text. Every language of the site has its own text; the visitor's
// site language picks it.

import { localizedPath, type Locale } from "@/i18n/config";

type Copy = {
  subject: string;
  preheader: string;
  title: string;
  intro: string;
  stepsTitle: string;
  steps: [title: string, text: string][];
  cta: string;
  beta: string;
  sign: [string, string];
  disclaimer: string;
  why: string;
  privacy: string;
};

const COPY: Record<Locale, Copy> = {
  en: {
    subject: "Welcome to DocRoute: make your timetable",
    preheader: "Passport, country, date: you get the day for every document.",
    title: "Thank you for joining DocRoute",
    intro: "The rules for moving to Europe are scattered across dozens of websites, often in a language you don't speak. DocRoute counts them back from the day you want to arrive, so every document has its date and a link to the official page.",
    stepsTitle: "Where to start",
    steps: [
      ["Make your timetable", "Choose your passport, country, purpose and date, and see the last day for every document."],
      ["Check the application deadlines", "The last day to apply at the faculties we have checked, the soonest first."],
      ["Keep your route in My route", "Save it and tick the steps off. They stay the same on every device."],
    ],
    cta: "Make my timetable",
    beta: "DocRoute is a free beta. If a rule looks wrong or something is hard to understand, reply to this email. It comes straight to us.",
    sign: ["Good luck with your move,", "The DocRoute team"],
    disclaimer: "DocRoute is a preparation tool, not legal advice. Universities and authorities make every decision.",
    why: "You received this email once because you created an account on DocRoute.",
    privacy: "Privacy Policy",
  },
  ru: {
    subject: "Добро пожаловать в DocRoute: составьте своё расписание",
    preheader: "Паспорт, страна, дата — и у каждого документа есть свой день.",
    title: "Спасибо, что вы с DocRoute",
    intro: "Правила переезда в Европу разбросаны по десяткам сайтов и часто написаны на языке, которого вы не знаете. DocRoute отсчитывает их назад от дня, когда вы хотите приехать: у каждого документа есть дата и ссылка на официальную страницу.",
    stepsTitle: "С чего начать",
    steps: [
      ["Составьте расписание", "Выберите паспорт, страну, цель и дату — и увидите последний день для каждого документа."],
      ["Посмотрите сроки подачи", "Последний день подачи на факультеты, которые мы проверили, — от ближайшего."],
      ["Сохраните маршрут в «Моём маршруте»", "Отмечайте сделанные шаги: отметки одинаковы на всех устройствах."],
    ],
    cta: "Составить моё расписание",
    beta: "DocRoute — бесплатная бета. Если правило кажется неверным или что-то непонятно, ответьте на это письмо: оно придёт прямо к нам.",
    sign: ["Удачи с переездом!", "Команда DocRoute"],
    disclaimer: "DocRoute — инструмент подготовки, а не юридическая консультация. Все решения принимают университеты и ведомства.",
    why: "Это письмо пришло один раз, потому что вы создали аккаунт в DocRoute.",
    privacy: "Политика конфиденциальности",
  },
  es: {
    subject: "Te damos la bienvenida a DocRoute: haz tu calendario",
    preheader: "Pasaporte, país, fecha: y cada documento tiene su día.",
    title: "Gracias por unirte a DocRoute",
    intro: "Las normas para mudarse a Europa están repartidas en decenas de sitios web, a menudo en un idioma que no hablas. DocRoute las cuenta hacia atrás desde el día en que quieres llegar: cada documento tiene su fecha y un enlace a la página oficial.",
    stepsTitle: "Por dónde empezar",
    steps: [
      ["Haz tu calendario", "Elige pasaporte, país, motivo y fecha, y mira el último día para cada documento."],
      ["Mira los plazos de solicitud", "El último día para solicitar plaza en las facultades que hemos comprobado, empezando por el más cercano."],
      ["Guarda tu ruta en Mi ruta", "Guárdala y marca los pasos. Quedan igual en todos tus dispositivos."],
    ],
    cta: "Hacer mi calendario",
    beta: "DocRoute es una beta gratuita. Si una norma parece incorrecta o algo no se entiende, responde a este correo: nos llega directamente.",
    sign: ["¡Suerte con tu mudanza!", "El equipo de DocRoute"],
    disclaimer: "DocRoute es una herramienta de preparación, no asesoría legal. Las universidades y las autoridades toman todas las decisiones.",
    why: "Has recibido este correo una sola vez porque creaste una cuenta en DocRoute.",
    privacy: "Política de privacidad",
  },
  zh: {
    subject: "欢迎来到 DocRoute：制作你的时间表",
    preheader: "护照、国家、日期：每份材料都有办理日。",
    title: "感谢你加入 DocRoute",
    intro: "搬到欧洲的规定分散在几十个网站上，而且常常是你看不懂的语言。DocRoute 从你想到达的那一天倒推：每份材料都有日期，并附官方页面链接。",
    stepsTitle: "从这里开始",
    steps: [
      ["制作你的时间表", "选择护照、国家、目的和日期，查看每份材料的最后一天。"],
      ["查看申请截止日", "我们核实过的院系的申请截止日，最近的排在前面。"],
      ["把路线保存在“我的路线”", "保存后可勾选步骤，所有设备保持一致。"],
    ],
    cta: "制作我的时间表",
    beta: "DocRoute 目前是免费测试版。如果某条规定看起来有误或难以理解，直接回复这封邮件即可，我们会收到。",
    sign: ["祝你搬家顺利！", "DocRoute 团队"],
    disclaimer: "DocRoute 是准备工具，不是法律意见。所有决定都由大学和主管部门作出。",
    why: "你创建了 DocRoute 账户，所以收到这封邮件（只会发送一次）。",
    privacy: "隐私政策",
  },
  hi: {
    subject: "DocRoute में आपका स्वागत है: अपनी समय-सारिणी बनाएँ",
    preheader: "पासपोर्ट, देश, तारीख़: हर दस्तावेज़ का दिन मिल जाता है।",
    title: "DocRoute से जुड़ने के लिए धन्यवाद",
    intro: "यूरोप जाने के नियम दर्जनों वेबसाइटों पर बिखरे होते हैं, अक्सर ऐसी भाषा में जो आप नहीं जानते। DocRoute उन्हें उस दिन से पीछे की ओर गिनता है जब आप पहुँचना चाहते हैं: हर दस्तावेज़ की तारीख़ और आधिकारिक पेज का लिंक मिलता है।",
    stepsTitle: "कहाँ से शुरू करें",
    steps: [
      ["अपनी समय-सारिणी बनाएँ", "पासपोर्ट, देश, मक़सद और तारीख़ चुनें और हर दस्तावेज़ का आख़िरी दिन देखें।"],
      ["आवेदन की अंतिम तिथियाँ देखें", "जिन फ़ैकल्टी को हमने जाँचा है, उनमें आवेदन का आख़िरी दिन, सबसे नज़दीकी पहले।"],
      ["अपना रूट मेरा रूट में रखें", "उसे सहेजें और चरणों पर निशान लगाएँ। वे हर डिवाइस पर एक जैसे रहते हैं।"],
    ],
    cta: "मेरी समय-सारिणी बनाएँ",
    beta: "DocRoute एक मुफ़्त बीटा है। अगर कोई नियम ग़लत लगे या कुछ समझ न आए, तो इस ईमेल का जवाब दें: यह सीधे हम तक पहुँचता है।",
    sign: ["आपके सफ़र के लिए शुभकामनाएँ,", "DocRoute टीम"],
    disclaimer: "DocRoute तैयारी का टूल है, कानूनी सलाह नहीं। हर फ़ैसला यूनिवर्सिटी और सरकारी विभाग करते हैं।",
    why: "आपको यह ईमेल एक बार मिला है क्योंकि आपने DocRoute पर खाता बनाया।",
    privacy: "निजता नीति",
  },
};

/** Where each step of the email leads. */
const STEP_PATHS = ["/", "/deadlines", "/my-route"] as const;

export function welcomeCopy(locale: Locale): Copy {
  return COPY[locale] ?? COPY.en;
}

const esc = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// The site's own face where it is installed, else the plain one of the device.
const FONT = "Commissioner,-apple-system,'Segoe UI',Roboto,'Noto Sans','Noto Sans Devanagari','PingFang SC','Microsoft YaHei',Arial,sans-serif";

export function welcomeEmail(locale: Locale, siteUrl: string) {
  const c = welcomeCopy(locale);
  const site = siteUrl.replace(/\/$/, "");
  const lang = locale === "zh" ? "zh-Hans" : locale;

  // Links open in the language of the email.
  const link = (path: string) => `${site}${localizedPath(path, locale)}`;

  const steps = c.steps
    .map(
      ([title, text], i) => `
              <tr>
                <td style="padding:14px 0;border-bottom:1px solid #c9d6e8;font:400 15px/1.5 ${FONT};color:#33406b">
                  <a href="${link(STEP_PATHS[i])}" style="font-weight:700;color:#0f1a3f;text-decoration:underline">${esc(title)}</a><br>${esc(text)}
                </td>
              </tr>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(c.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff">
  <tr>
    <td align="center" style="padding:28px 16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
        <tr>
          <td style="padding:0 0 18px 0">
            <a href="${link("/")}" style="text-decoration:none">
              <img src="${site}/email/docroute-logo.png" width="40" height="40" alt="" style="vertical-align:middle;border:0">
              <span style="vertical-align:middle;font:800 22px ${FONT};letter-spacing:-0.02em;color:#0f1a3f;padding-left:8px">Doc<span style="color:#d4502f">Route</span></span>
            </a>
          </td>
        </tr>
        <tr>
          <td style="background:#20356f;border-radius:12px 12px 0 0;font-size:0;line-height:0">
            <img src="${site}/email/house.jpg" width="560" alt="" style="display:block;width:100%;height:auto;border:0;border-radius:12px 12px 0 0">
          </td>
        </tr>
        <tr>
          <td style="background:#20356f;border-radius:0 0 12px 12px;padding:14px 28px 30px">
            <h1 style="margin:0 0 14px 0;font:800 30px/1.12 ${FONT};color:#fff0d4">${esc(c.title)}</h1>
            <p style="margin:0 0 22px 0;font:400 16px/1.55 ${FONT};color:#d9d3da">${esc(c.intro)}</p>
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td style="border-radius:8px;background:#ff795f">
                  <a href="${link("/")}" style="display:inline-block;padding:14px 24px;font:700 16px ${FONT};color:#0f1a3f;text-decoration:none">${esc(c.cta)}</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 0 0 0">
            <h2 style="margin:0 0 6px 0;font:800 20px/1.2 ${FONT};color:#0f1a3f">${esc(c.stepsTitle)}</h2>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:2px solid #0f1a3f">${steps}
            </table>
            <p style="margin:22px 0 0 0;font:400 15px/1.6 ${FONT};color:#33406b">${esc(c.beta)}</p>
            <p style="margin:22px 0 0 0;font:400 15px/1.6 ${FONT};color:#0f1a3f">${esc(c.sign[0])}<br><strong>${esc(c.sign[1])}</strong></p>
          </td>
        </tr>
        <tr>
          <td style="padding:26px 0 0 0;font:400 12px/1.6 ${FONT};color:#5a668c">
            ${esc(c.disclaimer)}<br>${esc(c.why)}<br>
            <a href="${link("/privacy")}" style="color:#5a668c">${esc(c.privacy)}</a>, <a href="mailto:docroutestu@gmail.com" style="color:#5a668c">docroutestu@gmail.com</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  const text = [
    c.title,
    "",
    c.intro,
    "",
    `${c.stepsTitle}:`,
    ...c.steps.map(([title, body], i) => `${title}. ${body}\n${link(STEP_PATHS[i])}\n`),
    `${c.cta}: ${link("/")}`,
    "",
    c.beta,
    "",
    c.sign[0],
    c.sign[1],
    "",
    "—",
    c.disclaimer,
    c.why,
    `${c.privacy}: ${link("/privacy")}`,
  ].join("\n");

  return { subject: c.subject, html, text };
}
