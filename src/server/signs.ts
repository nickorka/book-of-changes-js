/**
 * Hexagram (sign) lookup service.
 *
 * Port of Streamlit `boc/boc_ask_question.py` get_haxagrams() and
 * get_haxagrams_by_id(): fetches SIGNS_INFO rows for the requested language,
 * auto-translating missing rows from Russian with AI_COMPLETE (translate.ts).
 */

import { executeSql, escapeSql } from "./snowflake";
import { getModel } from "./i18n";
import { translateSqlExpr } from "./translate";

export interface SignInfo {
  SIGN: number;
  BINARY_SIGN: string;
  LANG_SIGN_NAME: string;
  LANG_SIGN_INFO: string;
}

function rowToSign(row: Record<string, unknown>): SignInfo {
  return {
    SIGN: Number(row.SIGN ?? 0),
    BINARY_SIGN: String(row.BINARY_SIGN ?? ""),
    LANG_SIGN_NAME: String(row.LANG_SIGN_NAME ?? ""),
    LANG_SIGN_INFO: String(row.LANG_SIGN_INFO ?? ""),
  };
}

/**
 * Look up hexagrams by sign number(s) (1..64), optionally with a future sign.
 * Port of get_haxagrams_by_id(sign_id, future_sign_id).
 */
export async function getHexagramsById(
  lang: string,
  signId: number,
  futureSignId: number | null = null
): Promise<SignInfo[]> {
  const signArr = [String(signId)];
  if (futureSignId !== null && signId !== futureSignId) {
    signArr.push(String(futureSignId));
  }
  const signsStr = signArr.join(",");
  const expectedCount = signArr.length;

  let rows = await executeSql(`
    SELECT SIGN, BINARY_SIGN, SIGN_NAME AS LANG_SIGN_NAME, SIGN_INFO AS LANG_SIGN_INFO
    FROM SIGNS_INFO
    WHERE LANG_CODE = '${escapeSql(lang)}' AND SIGN IN (${signsStr})
  `);

  if (rows.length < expectedCount) {
    const model = await getModel();
    await executeSql(`
      INSERT INTO SIGNS_INFO (SIGN, BINARY_SIGN, LANG_CODE, SIGN_NAME, SIGN_INFO)
      SELECT ru.SIGN, ru.BINARY_SIGN, '${escapeSql(lang)}',
             ${translateSqlExpr(model, "ru.SIGN_NAME", "ru", lang)},
             ${translateSqlExpr(model, "ru.SIGN_INFO", "ru", lang)}
      FROM SIGNS_INFO ru
      LEFT JOIN SIGNS_INFO existing
          ON existing.SIGN = ru.SIGN AND existing.LANG_CODE = '${escapeSql(lang)}'
      WHERE ru.LANG_CODE = 'ru' AND ru.SIGN IN (${signsStr})
        AND existing.SIGN IS NULL
    `);
    rows = await executeSql(`
      SELECT SIGN, BINARY_SIGN, SIGN_NAME AS LANG_SIGN_NAME, SIGN_INFO AS LANG_SIGN_INFO
      FROM SIGNS_INFO
      WHERE LANG_CODE = '${escapeSql(lang)}' AND SIGN IN (${signsStr})
    `);
  }

  return rows.map(rowToSign);
}

/**
 * Look up hexagrams by 6-bit binary sign(s), e.g. '111111', '000000'.
 * Port of get_haxagrams(binary_id, future_binary_id).
 */
export async function getHexagramsByBinary(
  lang: string,
  binaryId: string,
  futureBinaryId: string | null = null
): Promise<SignInfo[]> {
  const binArr = [binaryId];
  if (futureBinaryId && binaryId !== futureBinaryId) {
    binArr.push(futureBinaryId);
  }
  const binArrStr = binArr.map((b) => `'${escapeSql(b)}'`).join(",");
  const expectedCount = binArr.length;

  let rows = await executeSql(`
    SELECT SIGN, BINARY_SIGN, SIGN_NAME AS LANG_SIGN_NAME, SIGN_INFO AS LANG_SIGN_INFO
    FROM SIGNS_INFO
    WHERE LANG_CODE = '${escapeSql(lang)}' AND BINARY_SIGN IN (${binArrStr})
  `);

  if (rows.length < expectedCount) {
    const model = await getModel();
    await executeSql(`
      INSERT INTO SIGNS_INFO (SIGN, BINARY_SIGN, LANG_CODE, SIGN_NAME, SIGN_INFO)
      SELECT ru.SIGN, ru.BINARY_SIGN, '${escapeSql(lang)}',
             ${translateSqlExpr(model, "ru.SIGN_NAME", "ru", lang)},
             ${translateSqlExpr(model, "ru.SIGN_INFO", "ru", lang)}
      FROM SIGNS_INFO ru
      LEFT JOIN SIGNS_INFO existing
          ON existing.SIGN = ru.SIGN AND existing.LANG_CODE = '${escapeSql(lang)}'
      WHERE ru.LANG_CODE = 'ru' AND ru.BINARY_SIGN IN (${binArrStr})
        AND existing.SIGN IS NULL
    `);
    rows = await executeSql(`
      SELECT SIGN, BINARY_SIGN, SIGN_NAME AS LANG_SIGN_NAME, SIGN_INFO AS LANG_SIGN_INFO
      FROM SIGNS_INFO
      WHERE LANG_CODE = '${escapeSql(lang)}' AND BINARY_SIGN IN (${binArrStr})
    `);
  }

  return rows.map(rowToSign);
}
