import { NextRequest, NextResponse } from "next/server";
import { getInterfaceData } from "@/server/i18n";

export const dynamic = "force-dynamic";

/**
 * Bootstrap payload for the UI:
 * interface messages + trigram names + AI model + languages.
 * Missing translations are auto-filled from Russian via Cortex TRANSLATE
 * (same behaviour as the Streamlit init_interface()).
 */
export async function GET(req: NextRequest) {
  const lang = req.nextUrl.searchParams.get("lang") ?? "ru";
  try {
    const data = await getInterfaceData(lang);
    return NextResponse.json({ lang, ...data });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load interface",
      },
      { status: 503 }
    );
  }
}
