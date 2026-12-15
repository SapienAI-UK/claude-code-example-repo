import { NextResponse } from "next/server";
import { getBoardRows } from "@/db/queries/incidents";
import { requireRole } from "@/lib/auth";

export async function GET() {
  const auth = await requireRole("viewer");
  if (!auth.ok) return auth.response;

  const lines = getBoardRows();
  return NextResponse.json({ polledAt: lines[0]?.polledAt ?? null, lines });
}
