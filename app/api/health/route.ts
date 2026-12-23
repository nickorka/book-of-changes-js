import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Health endpoint (replaces Streamlit's /_stcore/health).
 * Used by uptime monitors and load balancers that only need a 200 OK.
 */
export async function GET() {
  return NextResponse.json({ status: "ok" });
}
