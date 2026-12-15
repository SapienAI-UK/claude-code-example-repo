import { NextResponse } from "next/server";
import { getBoardLines } from "@/db/queries/incidentCounts";
import { requireRole } from "@/lib/auth";

export async function GET() {
  const auth = await requireRole("viewer");
  if (!auth.ok) return auth.response;

  const lines = getBoardLines();
  return NextResponse.json({ polledAt: lines[0]?.polledAt ?? null, lines });
}
