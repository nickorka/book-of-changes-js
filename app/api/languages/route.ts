import { NextRequest, NextResponse } from "next/server";
import { getLanguages } from "@/server/i18n";

export const dynamic = "force-dynamic";

/** List of supported languages (LANGUAGES table). */
export async function GET(_req: NextRequest) {
  try {
    const languages = await getLanguages();
    return NextResponse.json({ languages });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load languages",
      },
      { status: 503 }
    );
  }
}
