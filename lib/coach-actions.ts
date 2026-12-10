"use server";

import { revalidatePath } from "next/cache";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { getViewer } from "@/lib/auth/session";
import { can } from "@/lib/rbac";

// ============================================================================
// Coach lifecycle mutations. Every action re-checks the caller is an admin/
// leader on the server — the client can't invoke these by faking a role.
//
// Two distinct concepts, deliberately separate buttons:
//   - status ACTIVE/INACTIVE  → the record. Controls assignment + rosters.
//                               Reversible. This is disable / reactivate.
//   - login (Firebase Auth)   → the account. Controls whether they can sign in
//                               and see data. revokeAccess disables it; takes
//                               effect on their next request.
// ============================================================================

async function requireAdmin() {
  const viewer = await getViewer();
  if (!viewer || !can(viewer.role, "archive_season")) {
    throw new Error("Not authorized.");
  }
  return viewer;
}

// Flip a seasonal coach to year-round (the "hired full time" path) or back.
export async function setEmployment(
  coachId: string,
  employment: "SEASONAL" | "YEAR_ROUND"
) {
  await requireAdmin();
  await adminDb().collection("coaches").doc(coachId).update({ employment });
  revalidatePath("/coaches");
}

// Disable a coach (drops them from assignment + rosters) or reactivate a
// returner. Reactivating stamps the current season onto their record so their
// history stays intact — one record, many seasons.
export async function setActive(
  coachId: string,
  active: boolean,
  currentSeason: number
) {
  await requireAdmin();
  const ref = adminDb().collection("coaches").doc(coachId);
  if (active) {
    const snap = await ref.get();
    const years: number[] = snap.data()?.seasonYears ?? [];
    const seasonYears = years.includes(currentSeason)
      ? years
      : [...years, currentSeason].sort();
    await ref.update({ status: "ACTIVE", seasonYears });
  } else {
    await ref.update({ status: "INACTIVE" });
  }
  revalidatePath("/coaches");
}

// End-of-season auto-expire: every SEASONAL coach that's still ACTIVE flips to
// INACTIVE. YEAR_ROUND coaches (admins + promoted staff) are untouched.
export async function closeSeason() {
  await requireAdmin();
  const snap = await adminDb()
    .collection("coaches")
    .where("employment", "==", "SEASONAL")
    .where("status", "==", "ACTIVE")
    .get();
  let n = 0;
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = adminDb().batch();
    for (const d of snap.docs.slice(i, i + 400)) {
      batch.update(d.ref, { status: "INACTIVE" });
      n++;
    }
    await batch.commit();
  }
  revalidatePath("/coaches");
  return n;
}

// Immediate access revocation. Disables the linked Firebase Auth account and
// strips their role claim, then revokes existing sessions so it bites on their
// next request — not next login. Only meaningful if a login is linked.
export async function revokeAccess(coachId: string) {
  await requireAdmin();
  const snap = await adminDb().collection("coaches").doc(coachId).get();
  const uid = snap.data()?.uid as string | undefined;
  if (!uid) return { ok: false, reason: "no-login" };

  await adminAuth().updateUser(uid, { disabled: true });
  await adminAuth().setCustomUserClaims(uid, { role: null });
  await adminAuth().revokeRefreshTokens(uid);
  revalidatePath("/coaches");
  return { ok: true };
}
