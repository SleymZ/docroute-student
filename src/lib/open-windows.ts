import { LOCALE_TAGS, type Locale } from "@/i18n/config";

// The big line on the house: how many faculties still take applications.
// Written here and not in the translation catalogues, because the noun and
// the verb change with the number in different ways in every language.

/** "40 windows to Europe are still open". Without open windows the line
 *  says what the site is for. The number and the little words hold on to the
 *  word after them (~ is a space that never breaks). */
export function windowsLine(count: number, locale: Locale): string {
  return words(count, locale).replaceAll("~", "\u00A0");
}

function words(count: number, locale: Locale): string {
  const rule = new Intl.PluralRules(LOCALE_TAGS[locale]).select(count);
  switch (locale) {
    case "ru":
      if (!count) return "Ваше окно в~Европу";
      if (rule === "one") return `${count}~окно в~Европу ещё~открыто`;
      return `${count}~${rule === "few" ? "окна" : "окон"} в~Европу ещё~открыты`;
    case "es":
      if (!count) return "Tu ventana a~Europa";
      return rule === "one" ? "1~ventana a~Europa sigue~abierta" : `${count}~ventanas a~Europa siguen~abiertas`;
    case "zh":
      return count ? `通往欧洲的 ${count} 扇窗还开着` : "通往欧洲的那扇窗";
    case "hi":
      if (!count) return "यूरोप की आपकी खिड़की";
      return count === 1 ? "यूरोप की 1 खिड़की अभी खुली है" : `यूरोप की ${count} खिड़कियाँ अभी खुली हैं`;
    default:
      if (!count) return "Your window to~Europe";
      return rule === "one" ? "1~window to~Europe is~still~open" : `${count}~windows to~Europe are~still~open`;
  }
}

/** Widths of the painted letters in thousandths of an em, measured in the
 *  browser: Commissioner 800 with FLAR and VOLM at 100 (--sign). */
const letterWidths: Record<string, number> = Object.fromEntries(
  (
    [
      [190, " \u00A0"],
      [291, "il"],
      [425, "fr"],
      [430, "t"],
      [475, "1s"],
      [490, "т"],
      [527, "eёzе"],
      [533, "aа"],
      [570, "27guvву"],
      [597, "nbdopqTикйнопрЕE35"],
      [625, "4689"],
      [680, "0BCВ"],
      [700, "Y"],
      [825, "ы"],
      [858, "wш"],
      [891, "mщ"],
    ] as const
  ).flatMap(([width, letters]) => [...letters].map((letter) => [letter, width])),
);

/** Width of the line in ems, so that it can be set across the whole wall.
 *  Hindi and Chinese come from the fonts of the device: a little is added. */
export function lineWidth(text: string): number {
  // The letters stand 0.022 em closer together (.sign h1).
  const width = [...text].reduce((sum, letter) => {
    if (/\p{Script=Han}/u.test(letter)) return sum + 1.02;
    if (/\p{Script=Devanagari}/u.test(letter)) return sum + (/\p{Mn}/u.test(letter) ? 0 : /\p{Mc}/u.test(letter) ? 0.32 : 0.79);
    return sum + (letterWidths[letter] ?? 640) / 1000 - 0.022;
  }, 0);
  return Math.round(width * 100) / 100;
}
