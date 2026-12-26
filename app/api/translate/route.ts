import { NextRequest, NextResponse } from "next/server";
import { aiTranslate } from "@/server/translate";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

interface TranslateBody {
  text?: string;
  srcLang?: string;
  tgtLang?: string;
}

/**
 * Re-translate an existing answer when the user switches language
 * (port of the AI_TRANSLATE branch in boc_analysis.py main()).
 */
export async function POST(req: NextRequest) {
  let body: TranslateBody;
  try {
    body = (await req.json()) as TranslateBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { text, srcLang = "ru", tgtLang } = body;
  if (!text || !tgtLang) {
    return NextResponse.json(
      { error: "text and tgtLang are required" },
      { status: 400 }
    );
  }
  if (srcLang === tgtLang) {
    return NextResponse.json({ text, lang: tgtLang });
  }

  try {
    const translated = await aiTranslate(text, srcLang, tgtLang);
    return NextResponse.json({ text: translated, lang: tgtLang });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Translation failed",
      },
      { status: 503 }
    );
  }
}
