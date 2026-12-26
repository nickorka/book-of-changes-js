/**
 * AI reading service.
 *
 * Faithful port of Streamlit `boc/boc_answer.py` get_boc_answer():
 *  1. resolve binary signs for the current + future hexagram from SIGNS_INFO
 *  2. compute the changing lines (6 = old yin, 9 = old yang)
 *  3. translate the question to Russian via AI_COMPLETE (translate.ts) when needed
 *  4. build the Russian prompt from SHORT_BOOK_OF_CHANGES descriptions
 *  5. call SNOWFLAKE.CORTEX.AI_COMPLETE(model, prompt, show_details => true)
 *  6. translate the answer back to the target language via AI_COMPLETE (translate.ts)
 *  7. log the reading into BOC_READINGS (failure is non-fatal, as before)
 */

import { executeSql, escapeSql } from "./snowflake";
import { getModel } from "./i18n";
import { aiTranslate } from "./translate";

const LINE_TO_NAME_MAP = [
  "beginning",
  "second",
  "third",
  "fourth",
  "fifth",
  "top",
];
const RU_LINE_TO_NAME_MAP = [
  "начальная",
  "вторая",
  "третья",
  "четвертая",
  "пятая",
  "верхняя",
];

export interface ReadingResult {
  answer: string;
  answerLang: string;
  ruAnswer: string;
  ruQuestion: string;
  signId: number;
  futureSignId: number;
  model: string;
}

interface AiCompleteResponse {
  choices?: Array<{ messages?: string }>;
  [key: string]: unknown;
}

export async function getBocAnswer(params: {
  lang: string;
  question: string;
  signId: number;
  futureSignId?: number;
  model?: string;
  userUuid?: string;
  userId?: string;
}): Promise<ReadingResult> {
  const {
    lang,
    question,
    signId,
    futureSignId = 0,
    model: modelParam,
    userUuid = "unknown",
    userId = "unknown",
  } = params;

  const model = modelParam || (await getModel());

  const signIds = String(signId) + (futureSignId > 0 ? `,${futureSignId}` : "");

  // 1. Get binary signs (Russian rows always exist as the source language)
  const signRows = await executeSql(`
    SELECT SIGN, BINARY_SIGN
    FROM SIGNS_INFO
    WHERE SIGN IN (${signIds})
      AND LANG_CODE = 'ru'
  `);

  let binId: string;
  let fBinId: string | null = null;
  if (futureSignId === 0) {
    binId = String(signRows[0]?.BINARY_SIGN ?? "");
  } else if (Number(signRows[0]?.SIGN) === signId) {
    binId = String(signRows[0]?.BINARY_SIGN ?? "");
    fBinId = String(signRows[1]?.BINARY_SIGN ?? "");
  } else {
    binId = String(signRows[1]?.BINARY_SIGN ?? "");
    fBinId = String(signRows[0]?.BINARY_SIGN ?? "");
  }

  const lines: string[] = [];
  const linesPos: number[] = [];
  if (fBinId !== null) {
    const lBinId = binId.split("");
    const lFBinId = fBinId.split("");
    lBinId.forEach((d, i) => {
      if (d !== lFBinId[i]) {
        linesPos.push(i + 1);
        const dSuffix = d === "0" ? "6" : "9";
        lines.push(`${LINE_TO_NAME_MAP[i]}_${dSuffix}`);
      }
    });
  }

  // 2. Translate question to Russian if needed
  let ruQuestion = question;
  if (lang !== "ru") {
    ruQuestion = await aiTranslate(question, lang, "ru");
  }

  // 3. Build prompt
  let prompt = `Подготовь ответ на вопрос в контексте основного знака.
            <вопрос>
            ${ruQuestion}
            </вопрос>
    `;

  const signDescRows = await executeSql(`
    SELECT SIGN, LINE, SIGN_DESC
    FROM SHORT_BOOK_OF_CHANGES
    WHERE SIGN IN (${signIds})
  `);

  const mainSignRows = signDescRows.filter(
    (r) => Number(r.LINE) === 0 && Number(r.SIGN) === signId
  );
  let mainSign = "";
  for (const row of mainSignRows) {
    mainSign += `${String(row.SIGN_DESC ?? "")}\n`;
  }

  let ruAnswer = "";
  let responseDict: AiCompleteResponse = {};

  if (mainSign.length > 0) {
    prompt += `
        <основной_знак>
            ${mainSign}
        </основной_знак>
        `;

    if (futureSignId > 0) {
      const lineRows = signDescRows.filter(
        (r) =>
          Number(r.SIGN) === signId &&
          linesPos.includes(Number(r.LINE))
      );
      let cases = "";
      for (const row of lineRows) {
        const linePos = Number(row.LINE);
        const lineName = RU_LINE_TO_NAME_MAP[linePos - 1];
        cases += `"${lineName.charAt(0).toUpperCase() + lineName.slice(1)} линия" гексаграммы: ${String(
          row.SIGN_DESC ?? ""
        )}\n`;
      }

      prompt += `При ответе учти влияние дополнительных обстоятелств:
                    <дополнительные_обстоятельства>
                        ${cases}
                    </дополнительные_обстоятельства>
                `;

      const futureRows = signDescRows.filter(
        (r) => Number(r.LINE) === 0 && Number(r.SIGN) === futureSignId
      );
      let futureSign = "";
      for (const row of futureRows) {
        futureSign += `${String(row.SIGN_DESC ?? "")}\n`;
      }

      if (futureSign.length > 0) {
        prompt += `

                    Дополнительных обстоятелства могут привести к описанию знака будущего:

                    <знак_будущего>
                    ${futureSign}
                    </знак_будущего>
                `;
      }
    }

    prompt += ` Подготовь ответ на поставленный вопрос в фомате markdown.

        Ответ:

        `;

    // 4. Call AI_COMPLETE
    try {
      const res = await executeSql(`
        SELECT AI_COMPLETE(
            model => '${escapeSql(model)}',
            prompt => '${escapeSql(prompt)}',
            show_details => true
        ) AS R
      `);
      const raw = res[0]?.R;
      responseDict =
        typeof raw === "string"
          ? (JSON.parse(raw) as AiCompleteResponse)
          : ((raw as AiCompleteResponse) ?? {});

      ruAnswer = "";
      for (const msgDict of responseDict.choices ?? []) {
        ruAnswer += (msgDict.messages ?? "") + "\n\n";
      }
      if (model.startsWith("deepseek")) {
        ruAnswer = ruAnswer.replace(/<think>[\s\S]*?<\/think>../g, "");
      }
    } catch (e) {
      ruAnswer = "";
      const answer = `ERROR: Something went wrong with final stage:\n\n Please contact us for the error.\n${
        e instanceof Error ? e.message : String(e)
      }`;
      // Mirror the Python behaviour: log stats and return the error text.
      await insertReadingStats({
        userUuid,
        userId,
        signId,
        futureSignId,
        ruQuestion,
        ruAnswer,
        lang,
        question,
        answer,
        responseDict,
      });
      return {
        answer,
        answerLang: lang,
        ruAnswer,
        ruQuestion,
        signId,
        futureSignId,
        model,
      };
    }
  } else {
    ruAnswer = `Не могу найти описание гексаграмы ${signId}`;
    responseDict = {};
  }

  // 5. Translate answer to target language
  let answer: string;
  try {
    if (lang === "ru") {
      answer = ruAnswer;
    } else {
      answer = (await aiTranslate(ruAnswer, "ru", lang)).replace(
        /\\n/g,
        "\n\n"
      );
    }
  } catch (e) {
    answer = `ERROR: Something went wrong with translation for answer:\n${ruAnswer}\nPlease contact us for the error.\n${
      e instanceof Error ? e.message : String(e)
    }`;
  }

  // 6. Save reading stats (non-fatal)
  await insertReadingStats({
    userUuid,
    userId,
    signId,
    futureSignId,
    ruQuestion,
    ruAnswer,
    lang,
    question,
    answer,
    responseDict,
  });

  return {
    answer,
    answerLang: lang,
    ruAnswer,
    ruQuestion,
    signId,
    futureSignId,
    model,
  };
}

async function insertReadingStats(params: {
  userUuid: string;
  userId: string;
  signId: number;
  futureSignId: number;
  ruQuestion: string;
  ruAnswer: string;
  lang: string;
  question: string;
  answer: string;
  responseDict: AiCompleteResponse;
}): Promise<void> {
  const {
    userUuid,
    userId,
    signId,
    futureSignId,
    ruQuestion,
    ruAnswer,
    lang,
    question,
    answer,
    responseDict,
  } = params;
  try {
    const { choices: _omit, ...stats } = responseDict;
    const statsStr = JSON.stringify(stats ?? {});
    await executeSql(`
      INSERT INTO BOC_READINGS (READING_DT, USER_UUID, USER_ID, SIGN_ID, FUTURE_SIGN_ID,
                                RU_QUESTION, RU_RESPONSE, LANG_CODE, LANG_QUESTION, LANG_RESPONSE, RESPONSE_STATS)
      SELECT CURRENT_TIMESTAMP(), '${escapeSql(userUuid)}', '${escapeSql(userId)}', ${signId}, ${futureSignId},
             '${escapeSql(ruQuestion)}',
             '${escapeSql(ruAnswer)}',
             '${escapeSql(lang)}',
             '${escapeSql(question)}',
             '${escapeSql(answer)}',
             PARSE_JSON('${escapeSql(statsStr)}')
    `);
  } catch {
    // Don't fail the answer if stats insert fails (same as the original).
  }
}
