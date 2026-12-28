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
  // The letters stand 0.022 em closer together.
  const width = [...text].reduce((sum, letter) => {
    if (/\p{Script=Han}/u.test(letter)) return sum + 1.02;
    if (/\p{Script=Devanagari}/u.test(letter)) return sum + (/\p{Mn}/u.test(letter) ? 0 : /\p{Mc}/u.test(letter) ? 0.32 : 0.79);
    return sum + (letterWidths[letter] ?? 640) / 1000 - 0.022;
  }, 0);
  return Math.round(width * 100) / 100;
}
