"use server";

import { revalidatePath } from "next/cache";
import { adminDb } from "@/lib/firebase/admin";
import { getViewer } from "@/lib/auth/session";
import { can } from "@/lib/rbac";
import { Viewer } from "@/lib/auth/viewer";

// Photos are stored as a resized data URL in interns/{id}/media/photo — a
// separate sub-doc so the (potentially large) image never loads with the
// dashboard roster. Storing here keeps us on Firebase's free plan; no Cloud
// Storage / Blaze required.

const MAX_BYTES = 900_000; // keep well under Firestore's 1MB doc limit

// Who may set THIS intern's photo: any admin/leadership; the parent of this
// intern's family; or a YEAR_ROUND coach assigned to this intern.
async function mayEditPhoto(viewer: Viewer, internId: string): Promise<boolean> {
  if (viewer.role === "ADMIN" || viewer.role === "LEADERSHIP") return true;

  if (viewer.role === "PARENT") {
    const snap = await adminDb().collection("interns").doc(internId).get();
    return snap.exists && snap.data()?.familyId === viewer.familyId;
  }

  if (viewer.role === "COACH") {
    if (!viewer.coachId) return false;
    // Must be year-round...
    const coachSnap = await adminDb()
      .collection("coaches")
      .doc(viewer.coachId)
      .get();
    if (coachSnap.data()?.employment !== "YEAR_ROUND") return false;
    // ...and actually assigned to this intern in some season.
    const enr = await adminDb()
      .collection("enrollments")
      .where("internId", "==", internId)
      .where("coachId", "==", viewer.coachId)
      .limit(1)
      .get();
    return !enr.empty;
  }

  return false;
}

export async function setInternPhoto(internId: string, dataUrl: string) {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, reason: "unauthenticated" };
  if (!can(viewer.role, "upload_intern_photo"))
    return { ok: false, reason: "forbidden" };
  if (!(await mayEditPhoto(viewer, internId)))
    return { ok: false, reason: "forbidden" };

  if (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl))
    return { ok: false, reason: "bad-format" };
  if (dataUrl.length > MAX_BYTES)
    return { ok: false, reason: "too-large" };

  await adminDb()
    .collection("interns")
    .doc(internId)
    .collection("media")
    .doc("photo")
    .set({
      dataUrl,
      updatedAt: new Date().toISOString(),
      updatedBy: viewer.uid,
    });
  revalidatePath(`/interns/${internId}`);
  return { ok: true };
}

export async function clearInternPhoto(internId: string) {
  const viewer = await getViewer();
  if (!viewer || !(await mayEditPhoto(viewer, internId)))
    return { ok: false, reason: "forbidden" };
  await adminDb()
    .collection("interns")
    .doc(internId)
    .collection("media")
    .doc("photo")
    .delete();
  revalidatePath(`/interns/${internId}`);
  return { ok: true };
}
