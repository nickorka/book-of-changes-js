/** Shared client-side types for the Book of Changes app. */

export interface Language {
  code: string;
  name: string;
}

export interface InterfaceData {
  messages: Record<string, string>;
  trigrams: Record<string, string>;
  model: string;
  languages: Language[];
}

/** A hexagram row from SIGNS_INFO. */
export interface SignInfo {
  SIGN: number;
  BINARY_SIGN: string;
  LANG_SIGN_NAME: string;
  LANG_SIGN_INFO: string;
}

/** Hexagram enriched with trigram names for display. */
export interface DisplaySign extends SignInfo {
  lowerTrigram: string;
  upperTrigram: string;
}

export interface SignLine {
  coins?: number[];
  sum: number;
  solid: boolean;
}

export interface SignState {
  ready: boolean;
  lines: Record<number, SignLine>;
  binaryId?: string;
  sign?: DisplaySign;
  futureBinaryId?: string;
  futureLines?: Record<number, SignLine>;
  futureSign?: DisplaySign;
}

export interface AnswerState {
  answer: string;
  answerLang: string;
  ruAnswer: string;
  /**
   * Translations of the current reading per language code (incl. 'ru').
   * Filled lazily, only for languages the user actually switches to; cleared
   * together with the answer on reset / new question.
   */
  translations: Record<string, string>;
  signId: number;
  futureSignId: number;
}

/** Enrich a raw sign with lower/upper trigram names. */
export function findSign(
  binaryId: string,
  hexagrams: SignInfo[],
  trigrams: Record<string, string>
): DisplaySign {
  const sign = hexagrams.find((s) => s.BINARY_SIGN === binaryId);
  const res: DisplaySign = {
    SIGN: sign?.SIGN ?? 0,
    BINARY_SIGN: binaryId,
    LANG_SIGN_NAME: sign?.LANG_SIGN_NAME ?? "",
    LANG_SIGN_INFO: sign?.LANG_SIGN_INFO ?? "",
    lowerTrigram: trigrams[binaryId.slice(0, 3)] ?? "",
    upperTrigram: trigrams[binaryId.slice(3, 6)] ?? "",
  };
  return res;
}

/** Toss 3 coins: each coin is 2 (yin) or 3 (yang); return the sum. */
export function tossCoins(): number[] {
  const coins: number[] = [];
  for (let c = 0; c < 3; c++) {
    coins.push(Math.random() < 0.5 ? 2 : 3);
  }
  return coins;
}

/** Build binary id ('1' solid / '0' broken) from lines, bottom-up. */
export function linesToBinary(lines: Record<number, SignLine>): string {
  return Object.keys(lines)
    .map(Number)
    .sort((a, b) => a - b)
    .map((i) => (lines[i].solid ? "1" : "0"))
    .join("");
}

/** Derive the future hexagram lines from changing lines (6 -> yang, 9 -> yin). */
export function futureLinesFrom(
  lines: Record<number, SignLine>
): Record<number, SignLine> {
  const future: Record<number, SignLine> = {};
  for (const key of Object.keys(lines)) {
    const i = Number(key);
    const temp = { ...lines[i] };
    if (temp.sum === 6) {
      temp.solid = true;
      temp.sum = 7;
    } else if (temp.sum === 9) {
      temp.solid = false;
      temp.sum = 8;
    }
    future[i] = temp;
  }
  return future;
}

/** Format helper for the '{}' placeholders in interface messages. */
export function formatMsg(template: string, ...args: (string | number)[]): string {
  let out = template;
  for (const arg of args) {
    out = out.replace("{}", String(arg));
  }
  return out;
}

/** Clean up model answer for rendering (same replacements as boc_analysis). */
export function cleanAnswer(answer: string): string {
  return answer
    .replace(/\\n/g, "\n")
    .replace(/markdown/g, "")
    .replace(/```/g, "");
}
