import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminAuth } from "@/lib/firebase/admin";
import { Viewer } from "./viewer";
import { Role } from "@/lib/types";

// ============================================================================
// Session lifecycle. Client signs in, sends its ID token to /api/session,
// we exchange it for an httpOnly session cookie. Server code reads that cookie
// and verifies it on every request — the client can't forge a role.
// ============================================================================

const COOKIE = "ec_session";
const EXPIRES_MS = 1000 * 60 * 60 * 24 * 5; // 5 days

export async function createSession(idToken: string): Promise<void> {
  const sessionCookie = await adminAuth().createSessionCookie(idToken, {
    expiresIn: EXPIRES_MS,
  });
  const store = await cookies();
  store.set(COOKIE, sessionCookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: EXPIRES_MS / 1000,
    path: "/",
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

// Resolve the current user from the verified cookie. Returns null if not
// signed in or the cookie is stale/revoked.
export async function getViewer(): Promise<Viewer | null> {
  const store = await cookies();
  const cookie = store.get(COOKIE)?.value;
  if (!cookie) return null;

  try {
    // checkRevoked = true so a disabled/deleted user loses access immediately.
    const decoded = await adminAuth().verifySessionCookie(cookie, true);
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      role: (decoded.role as Role) ?? "PARENT",
      coachId: decoded.coachId as string | undefined,
      familyId: decoded.familyId as string | undefined,
      worksiteId: decoded.worksiteId as string | undefined,
    };
  } catch {
    return null;
  }
}

// Use in server components that require a signed-in user.
export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  return viewer;
}
