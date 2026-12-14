import { NextResponse } from "next/server";
import { decideLink, isLinkAction } from "@/db/queries/links";
import { requireRole } from "@/lib/auth";

/** Confirms or dismisses a suggested link, or undoes a dismissal. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/links/[id]">) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: "Link not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as { action?: unknown };
  if (!isLinkAction(body.action)) {
    return NextResponse.json(
      { error: "action must be confirm, dismiss or undo" },
      { status: 400 },
    );
  }

  if (!decideLink(id, body.action, auth.session.username)) {
    return NextResponse.json(
      { error: "That link has already been decided or no longer exists. Refresh the page." },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true });
}
