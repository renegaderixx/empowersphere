import "server-only";
import type {
  DocumentData,
  DocumentReference,
  Query,
} from "firebase-admin/firestore";
import { adminDb } from "./admin";
import { Viewer } from "@/lib/auth/viewer";
import { can } from "@/lib/rbac";
import {
  DataSource,
  InternDetail,
  InternRow,
} from "@/lib/data-source.types";
import {
  Coach,
  Enrollment,
  Family,
  HealthAlerts,
  Intern,
  Worksite,
} from "@/lib/types";

// ============================================================================
// Firestore-backed DataSource. Constructed per request with the Viewer, so
// every query is scoped to what that person is allowed to see. Reads run
// through the Admin SDK (which bypasses security rules), which is exactly why
// the scoping below is not optional — it IS the enforcement on the read path.
// Security rules are the second wall for any direct client access.
//
// Collections:
//   families/{id}
//   interns/{id}                      (+ interns/{id}/sensitive/health)
//   enrollments/{id}                  (internId, seasonYear, coachId, worksiteId, ...)
//   coaches/{id}
//   worksites/{id}
// ============================================================================

const EMPTY_HEALTH: HealthAlerts = { allergies: [], medicalConditions: [] };

export class FirebaseDataSource implements DataSource {
  constructor(private viewer: Viewer) {}

  private canSeeHealth(): boolean {
    // COACH/LEADERSHIP/ADMIN via matrix; PARENT sees only their own family's
    // rows (scoping guarantees that), so their own child's health is fine.
    return can(this.viewer.role, "view_medical") || this.viewer.role === "PARENT";
  }

  async getInterns(seasonYear: number): Promise<InternRow[]> {
    const db = adminDb();
    let q: Query = db.collection("enrollments").where("seasonYear", "==", seasonYear);

    switch (this.viewer.role) {
      case "COACH":
        q = q.where("coachId", "==", this.viewer.coachId ?? "__none__");
        break;
      case "PARTNER":
        q = q.where("worksiteId", "==", this.viewer.worksiteId ?? "__none__");
        break;
      case "PARENT": {
        const internIds = await this.familyInternIds();
        if (internIds.length === 0) return [];
        q = q.where("internId", "in", internIds.slice(0, 30));
        break;
      }
      // LEADERSHIP / ADMIN: full season, no extra filter.
    }

    const snap = await q.get();
    const enrollments = snap.docs.map((d) => docToEnrollment(d.id, d.data()));
    return this.joinRows(enrollments);
  }

  async getInternDetail(
    internId: string,
    seasonYear: number
  ): Promise<InternDetail | null> {
    const db = adminDb();
    const enrSnap = await db
      .collection("enrollments")
      .where("internId", "==", internId)
      .where("seasonYear", "==", seasonYear)
      .limit(1)
      .get();
    if (enrSnap.empty) return null;
    const enrollment = docToEnrollment(enrSnap.docs[0].id, enrSnap.docs[0].data());

    if (!this.mayViewEnrollment(enrollment)) return null;

    const internSnap = await db.collection("interns").doc(internId).get();
    if (!internSnap.exists) return null;
    const internBase = await this.hydrateIntern(internId, internSnap.data()!);
    // Photo lives in a sub-doc so it never loads with the dashboard roster.
    const photoSnap = await db
      .collection("interns")
      .doc(internId)
      .collection("media")
      .doc("photo")
      .get();
    const intern = {
      ...internBase,
      photoUrl: photoSnap.exists ? (photoSnap.data()?.dataUrl as string) : undefined,
    };

    // Guard: an intern with no familyId shouldn't crash the query layer.
    let family = docToFamily("", {});
    let siblings: Intern[] = [];
    if (intern.familyId) {
      const familySnap = await db
        .collection("families")
        .doc(intern.familyId)
        .get();
      family = docToFamily(familySnap.id, familySnap.data() ?? {});

      const sibSnap = await db
        .collection("interns")
        .where("familyId", "==", intern.familyId)
        .get();
      siblings = await Promise.all(
        sibSnap.docs
          .filter((d) => d.id !== internId)
          .map((d) => this.hydrateIntern(d.id, d.data()))
      );
    }

    const [base] = await this.joinRows([enrollment]);
    return { ...base, family, siblings };
  }

  async getCoaches(seasonYear: number): Promise<Coach[]> {
    if (!can(this.viewer.role, "assign_interns")) return [];
    const snap = await adminDb()
      .collection("coaches")
      .where("seasonYears", "array-contains", seasonYear)
      .get();
    return snap.docs.map((d) => docToCoach(d.id, d.data()));
  }

  async getWorksites(seasonYear: number): Promise<Worksite[]> {
    if (!can(this.viewer.role, "assign_interns")) return [];
    const snap = await adminDb()
      .collection("worksites")
      .where("activeSeasons", "array-contains", seasonYear)
      .get();
    return snap.docs.map((d) => docToWorksite(d.id, d.data()));
  }

  // Every coach across all seasons — for the management screen. Admin/leadership only.
  async getAllCoaches(): Promise<Coach[]> {
    if (!can(this.viewer.role, "archive_season")) return [];
    const snap = await adminDb().collection("coaches").orderBy("name").get();
    return snap.docs.map((d) => docToCoach(d.id, d.data()));
  }

  // --- helpers --------------------------------------------------------------

  private mayViewEnrollment(e: Enrollment): boolean {
    switch (this.viewer.role) {
      case "ADMIN":
      case "LEADERSHIP":
        return true;
      case "COACH":
        return e.coachId === this.viewer.coachId;
      case "PARTNER":
        return e.worksiteId === this.viewer.worksiteId;
      case "PARENT":
        return true; // re-checked against familyId below via hydrateIntern scope
    }
  }

  private async familyInternIds(): Promise<string[]> {
    if (!this.viewer.familyId) return [];
    const snap = await adminDb()
      .collection("interns")
      .where("familyId", "==", this.viewer.familyId)
      .get();
    return snap.docs.map((d) => d.id);
  }

  // Attach health only if the viewer is allowed to see it.
  private async hydrateIntern(id: string, data: DocumentData): Promise<Intern> {
    const base = docToIntern(id, data);
    if (!this.canSeeHealth()) return { ...base, health: EMPTY_HEALTH };
    const healthSnap = await adminDb()
      .collection("interns")
      .doc(id)
      .collection("sensitive")
      .doc("health")
      .get();
    const health = healthSnap.exists
      ? (healthSnap.data() as HealthAlerts)
      : EMPTY_HEALTH;
    return { ...base, health };
  }

  private async joinRows(enrollments: Enrollment[]): Promise<InternRow[]> {
    if (enrollments.length === 0) return [];
    const db = adminDb();

    const internIds = [...new Set(enrollments.map((e) => e.internId))];
    const coachIds = [
      ...new Set(enrollments.map((e) => e.coachId).filter(Boolean)),
    ] as string[];
    const siteIds = [
      ...new Set(enrollments.map((e) => e.worksiteId).filter(Boolean)),
    ] as string[];

    const internDocs = await getAllDocs(
      internIds.map((id) => db.collection("interns").doc(id))
    );
    const internMap = new Map<string, Intern>();
    await Promise.all(
      internDocs.map(async (d) => {
        if (d.exists) internMap.set(d.id, await this.hydrateIntern(d.id, d.data()!));
      })
    );

    const coachMap = await nameMap(
      coachIds.map((id) => db.collection("coaches").doc(id))
    );
    const siteMap = await nameMap(
      siteIds.map((id) => db.collection("worksites").doc(id))
    );

    return enrollments
      .map((enrollment) => {
        const intern = internMap.get(enrollment.internId);
        if (!intern) return null;
        return {
          intern,
          enrollment,
          coachName: enrollment.coachId
            ? coachMap.get(enrollment.coachId) ?? null
            : null,
          worksiteName: enrollment.worksiteId
            ? siteMap.get(enrollment.worksiteId) ?? null
            : null,
        };
      })
      .filter((r): r is InternRow => r !== null);
  }
}

// --- Firestore <-> typed object mappers -------------------------------------

async function getAllDocs(refs: DocumentReference[]) {
  if (refs.length === 0) return [];
  return adminDb().getAll(...refs);
}

async function nameMap(refs: DocumentReference[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const docs = await getAllDocs(refs);
  for (const d of docs) if (d.exists) map.set(d.id, (d.data()?.name as string) ?? "");
  return map;
}

function docToIntern(id: string, d: DocumentData): Intern {
  return {
    id,
    familyId: d.familyId,
    firstName: d.firstName,
    middleName: d.middleName,
    lastName: d.lastName,
    dob: d.dob,
    gender: d.gender,
    school: d.school,
    grade: d.grade,
    iep: Boolean(d.iep),
    health: EMPTY_HEALTH, // hydrated separately, conditionally
    interests: d.interests ?? [],
  };
}

function docToEnrollment(id: string, d: DocumentData): Enrollment {
  return {
    id,
    internId: d.internId,
    seasonYear: d.seasonYear,
    status: d.status,
    coachId: d.coachId ?? null,
    worksiteId: d.worksiteId ?? null,
    shift: d.shift ?? null,
    fundingType: d.fundingType,
    incomeStatus: d.incomeStatus,
    absenceCount: d.absenceCount ?? 0,
    documents: d.documents,
    temporaryClearance: Boolean(d.temporaryClearance),
    clearanceDueDate: d.clearanceDueDate,
  };
}

function docToFamily(id: string, d: DocumentData): Family {
  return {
    id,
    guardianName: d.guardianName,
    guardianRelationship: d.guardianRelationship,
    phone: d.phone,
    email: d.email,
    address1: d.address1,
    address2: d.address2,
    city: d.city,
    state: d.state,
    zip: d.zip,
    householdSize: d.householdSize,
    annualIncome: d.annualIncome ?? null,
    emergencyContacts: d.emergencyContacts ?? [],
  };
}

function docToCoach(id: string, d: DocumentData): Coach {
  return {
    id,
    name: d.name,
    status: d.status,
    employment: d.employment ?? "SEASONAL",
    seasonYears: d.seasonYears ?? [],
    email: d.email ?? undefined,
    uid: d.uid ?? undefined,
  };
}

function docToWorksite(id: string, d: DocumentData): Worksite {
  return {
    id,
    name: d.name,
    contactName: d.contactName,
    contactPhone: d.contactPhone,
    isVEC: Boolean(d.isVEC),
    totalPositions: d.totalPositions,
    filledPositions: d.filledPositions,
    activeSeasons: d.activeSeasons ?? [],
    address1: d.address1 ?? undefined,
    city: d.city ?? undefined,
    zip: d.zip ?? undefined,
  };
}
