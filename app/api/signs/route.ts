import { NextRequest, NextResponse } from "next/server";
import { getHexagramsById, getHexagramsByBinary } from "@/server/signs";

export const dynamic = "force-dynamic";

/**
 * Hexagram lookup.
 *  /api/signs?lang=ru&ids=1,2          -> by sign number(s)
 *  /api/signs?lang=ru&binary=111111    -> by binary sign(s), comma separated
 * Missing translations are auto-generated from Russian (Cortex TRANSLATE).
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const lang = params.get("lang") ?? "ru";
  const ids = params.get("ids");
  const binary = params.get("binary");

  if (!ids && !binary) {
    return NextResponse.json(
      { error: "Provide either ids=1,2 or binary=111111 parameter" },
      { status: 400 }
    );
  }

  try {
    if (ids) {
      const parsed = ids
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0 && n < 65);
      if (parsed.length === 0) {
        return NextResponse.json(
          { error: "ids must be integers between 1 and 64" },
          { status: 400 }
        );
      }
      const signs = await getHexagramsById(
        lang,
        parsed[0],
        parsed.length > 1 ? parsed[1] : null
      );
      return NextResponse.json({ signs });
    }

    const binaries = (binary as string)
      .split(",")
      .map((s) => s.trim())
      .filter((b) => /^[01]{6}$/.test(b));
    if (binaries.length === 0) {
      return NextResponse.json(
        { error: "binary must be 6-bit strings, e.g. 111111" },
        { status: 400 }
      );
    }
    const signs = await getHexagramsByBinary(
      lang,
      binaries[0],
      binaries.length > 1 ? binaries[1] : null
    );
    return NextResponse.json({ signs });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load signs",
      },
      { status: 503 }
    );
  }
}
