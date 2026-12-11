import { NextRequest, NextResponse } from "next/server";
import { createSession, destroySession } from "@/lib/auth/session";

export const runtime = "nodejs";

// Client sends its Firebase ID token here after signing in; we verify it and
// set the httpOnly session cookie.
export async function POST(req: NextRequest) {
  const { idToken } = await req.json().catch(() => ({ idToken: null }));
  if (!idToken) {
    return NextResponse.json({ error: "Missing idToken" }, { status: 400 });
  }
  try {
    await createSession(idToken);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }
}

export async function DELETE() {
  await destroySession();
  return NextResponse.json({ ok: true });
}
