import { NextRequest, NextResponse } from "next/server";
import { getBocAnswer } from "@/server/reading";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

interface ReadingBody {
  question?: string;
  lang?: string;
  signId?: number;
  futureSignId?: number;
  userUuid?: string;
  userId?: string;
}

/**
 * AI analysis of a hexagram reading.
 * Port of Streamlit boc_analysis.py + boc_answer.py get_boc_answer().
 * Returns the answer in the requested language (translated via AI_COMPLETE, see src/server/translate.ts),
 * plus the Russian original used for follow-up re-translations.
 */
export async function POST(req: NextRequest) {
  let body: ReadingBody;
  try {
    body = (await req.json()) as ReadingBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const {
    question,
    lang = "ru",
    signId,
    futureSignId = 0,
    userUuid = "unknown",
    userId = "unknown",
  } = body;

  if (!question || typeof question !== "string" || question.length === 0) {
    return NextResponse.json({ error: "question is required" }, { status: 400 });
  }
  if (!signId || !Number.isInteger(signId) || signId < 1 || signId > 64) {
    return NextResponse.json(
      { error: "signId must be an integer between 1 and 64" },
      { status: 400 }
    );
  }

  try {
    const result = await getBocAnswer({
      lang,
      question,
      signId,
      futureSignId:
        Number.isInteger(futureSignId) && futureSignId > 0 ? futureSignId : 0,
      userUuid,
      userId,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to get the answer",
      },
      { status: 503 }
    );
  }
}
