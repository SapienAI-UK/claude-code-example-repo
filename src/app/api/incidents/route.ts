import { NextResponse } from "next/server";
import { getDismissedLinks, getIncidents, getSuggestedLinks } from "@/db/queries/links";
import { hasRole, requireRole } from "@/lib/auth";

/** Confirmed incidents for everyone; suggested and dismissed links for admins only. */
export async function GET() {
  const auth = await requireRole("viewer");
  if (!auth.ok) return auth.response;

  const incidents = getIncidents();
  if (!hasRole(auth.session, "admin")) return NextResponse.json({ incidents });

  return NextResponse.json({
    incidents,
    suggested: getSuggestedLinks(),
    dismissed: getDismissedLinks(),
  });
}
