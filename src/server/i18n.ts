/**
 * Interface texts / trigram names / languages service.
 *
 * Port of Streamlit `app.py` init_interface() + get_ru_counts():
 *  - reads INTERFACE_TEXT and TRIGRAM_INFO for the requested language,
 *  - auto-translates the missing rows from Russian with
 *    SNOWFLAKE.CORTEX.TRANSLATE and persists them (same INSERT ... SELECT),
 *  - exposes the AI model name (AI_MODEL table) and language list.
 */

import { executeSql, escapeSql } from "./snowflake";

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

let cachedCounts: { interface: number; trigram: number } | null = null;

async function getRuCounts(): Promise<{ interface: number; trigram: number }> {
  if (cachedCounts) return cachedCounts;
  const rows = await executeSql(`
    SELECT
      (SELECT COUNT(*) AS CNT FROM INTERFACE_TEXT WHERE LANG_CODE = 'ru') AS INTERFACE_CNT,
      (SELECT COUNT(*) AS CNT FROM TRIGRAM_INFO WHERE LANG_CODE = 'ru') AS TRIGRAM_CNT
  `);
  cachedCounts = {
    interface: Number(rows[0]?.INTERFACE_CNT ?? 0),
    trigram: Number(rows[0]?.TRIGRAM_CNT ?? 0),
  };
  return cachedCounts;
}

export async function getModel(): Promise<string> {
  const rows = await executeSql(`SELECT NAME FROM AI_MODEL`);
  return String(rows[0]?.NAME ?? "claude-4-sonnet");
}

export async function getLanguages(): Promise<Language[]> {
  const rows = await executeSql(
    `SELECT CODE, NATIVE_NAME AS NAME FROM LANGUAGES ORDER BY CODE`
  );
  return rows.map((r) => ({
    code: String(r.CODE ?? ""),
    name: String(r.NAME ?? r.CODE ?? ""),
  }));
}

/** Load interface messages for a language, auto-translating missing rows. */
export async function getInterfaceMessages(
  lang: string
): Promise<Record<string, string>> {
  const { interface: ruCount } = await getRuCounts();

  let rows = await executeSql(
    `SELECT CODE, LANG_TEXT FROM INTERFACE_TEXT WHERE LANG_CODE = '${escapeSql(lang)}'`
  );

  if (rows.length < ruCount) {
    // Port of the INSERT ... SELECT with SNOWFLAKE.CORTEX.TRANSLATE
    await executeSql(`
      INSERT INTO INTERFACE_TEXT (CODE, LANG_CODE, LANG_TEXT)
      SELECT ru.CODE, '${escapeSql(lang)}',
             SNOWFLAKE.CORTEX.TRANSLATE(ru.LANG_TEXT, 'ru', '${escapeSql(lang)}')
      FROM INTERFACE_TEXT ru
      LEFT JOIN INTERFACE_TEXT existing
          ON existing.CODE = ru.CODE AND existing.LANG_CODE = '${escapeSql(lang)}'
      WHERE ru.LANG_CODE = 'ru'
        AND existing.CODE IS NULL
    `);
    rows = await executeSql(
      `SELECT CODE, LANG_TEXT FROM INTERFACE_TEXT WHERE LANG_CODE = '${escapeSql(lang)}'`
    );
  }

  const messages: Record<string, string> = {};
  for (const row of rows) {
    messages[String(row.CODE)] = String(row.LANG_TEXT ?? "");
  }
  return messages;
}

/** Load trigram names (binary 3-bit sign -> localized name). */
export async function getTrigramNames(
  lang: string
): Promise<Record<string, string>> {
  const { trigram: ruCount } = await getRuCounts();

  let rows = await executeSql(
    `SELECT BINARY_SIGN, SIGN_NAME AS LANG_TEXT FROM TRIGRAM_INFO WHERE LANG_CODE = '${escapeSql(lang)}'`
  );

  if (rows.length < ruCount) {
    await executeSql(`
      INSERT INTO TRIGRAM_INFO (BINARY_SIGN, LANG_CODE, SIGN_NAME)
      SELECT ru.BINARY_SIGN, '${escapeSql(lang)}',
             SNOWFLAKE.CORTEX.TRANSLATE(ru.SIGN_NAME, 'ru', '${escapeSql(lang)}')
      FROM TRIGRAM_INFO ru
      LEFT JOIN TRIGRAM_INFO existing
          ON existing.BINARY_SIGN = ru.BINARY_SIGN AND existing.LANG_CODE = '${escapeSql(lang)}'
      WHERE ru.LANG_CODE = 'ru'
        AND existing.BINARY_SIGN IS NULL
    `);
    rows = await executeSql(
      `SELECT BINARY_SIGN, SIGN_NAME AS LANG_TEXT FROM TRIGRAM_INFO WHERE LANG_CODE = '${escapeSql(lang)}'`
    );
  }

  const trigrams: Record<string, string> = {};
  for (const row of rows) {
    trigrams[String(row.BINARY_SIGN)] = String(row.LANG_TEXT ?? "");
  }
  return trigrams;
}

/** One call that fetches everything the SPA bootstrap needs. */
export async function getInterfaceData(lang: string): Promise<InterfaceData> {
  const [messages, trigrams, model, languages] = await Promise.all([
    getInterfaceMessages(lang),
    getTrigramNames(lang),
    getModel(),
    getLanguages(),
  ]);
  return { messages, trigrams, model, languages };
}

/** Cortex AI_TRANSLATE wrapper used for on-the-fly answer translation. */
export async function aiTranslate(
  text: string,
  srcLang: string,
  tgtLang: string
): Promise<string> {
  const rows = await executeSql(
    `SELECT AI_TRANSLATE('${escapeSql(text)}', '${escapeSql(srcLang)}', '${escapeSql(tgtLang)}') AS A`
  );
  return String(rows[0]?.A ?? "");
}
