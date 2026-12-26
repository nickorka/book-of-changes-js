/**
 * LLM translation via Cortex AI_COMPLETE.
 *
 * Replaces AI_TRANSLATE / SNOWFLAKE.CORTEX.TRANSLATE: the model is asked for a
 * proofread translation (grammar, punctuation, spelling, terminology, markdown
 * preserved) instead of a literal machine translation. The same prompt lives
 * in db/functions.sql (BOC_TRANSLATE) for the Snowpark procedures.
 */

import { executeSql, escapeSql } from "./snowflake";
import { getModel } from "./i18n";

const PROMPT_HEAD = `You are a professional literary translator and proofreader specialising in the I Ching (Book of Changes).
Translate the text inside the <text> tags from the language with ISO 639-1 code "{src}" into the language with ISO 639-1 code "{tgt}".

Requirements:
- Convey the full meaning, tone and style of the original; do not add, omit, summarise or explain anything.
- Use correct grammar, spelling, punctuation, typography (quotation marks, dashes, capitalisation) and word agreement of the target language.
- Write natural, fluent text as a native speaker would, not a word-for-word rendering.
- Use the established target-language terminology for I Ching concepts (hexagrams, trigrams, lines, yin/yang); keep names, numbers and symbols consistent.
- Preserve the markdown formatting, line breaks, lists, headings, emphasis, HTML tags and placeholders exactly as in the original.
- If the text is already in the target language, return it with only grammar and punctuation corrected.
- Before answering, proofread your translation and fix any errors.
- Output ONLY the final translated text: no tags, quotes, notes, explanations or preamble.

<text>
`;
const PROMPT_TAIL = `
</text>`;

function promptHead(srcLang: string, tgtLang: string): string {
  return PROMPT_HEAD.replace("{src}", srcLang).replace("{tgt}", tgtLang);
}

/**
 * SQL expression translating `textExpr` (a column or SQL expression) — the
 * drop-in replacement for SNOWFLAKE.CORTEX.TRANSLATE(textExpr, src, tgt) in
 * the INSERT ... SELECT backfills.
 */
export function translateSqlExpr(
  model: string,
  textExpr: string,
  srcLang: string,
  tgtLang: string
): string {
  return `TRIM(AI_COMPLETE('${escapeSql(model)}',
            CONCAT('${escapeSql(promptHead(srcLang, tgtLang))}', ${textExpr}, '${escapeSql(PROMPT_TAIL)}'),
            {'temperature': 0}))`;
}

/** Translate a single text value (questions, answers, /api/translate). */
export async function aiTranslate(
  text: string,
  srcLang: string,
  tgtLang: string
): Promise<string> {
  const model = await getModel();
  const rows = await executeSql(
    `SELECT TRIM(AI_COMPLETE(?, CONCAT(?, ?, ?), {'temperature': 0})) AS A`,
    [model, promptHead(srcLang, tgtLang), text, PROMPT_TAIL]
  );
  return String(rows[0]?.A ?? "");
}
