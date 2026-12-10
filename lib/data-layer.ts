import { redirect } from "next/navigation";
import {
  Coach,
  Enrollment,
  Intern,
  Worksite,
} from "./types";
import {
  DataSource,
  InternDetail,
  InternRow,
} from "./data-source.types";
import {
  coaches as mockCoaches,
  enrollments as mockEnrollments,
  families as mockFamilies,
  interns as mockInterns,
  worksites as mockWorksites,
} from "./mock-data";

// ============================================================================
// resolveDataSource() is what every server page calls. In production (env vars
// present) it returns a request-scoped Firestore source tied to the signed-in
// viewer, redirecting to /login if there's no valid session. With no env vars
// it returns mock data and NO auth — that's local dev only.
// ============================================================================

export const CURRENT_SEASON = 2026;

function firebaseConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

export async function resolveDataSource(): Promise<DataSource> {
  if (!firebaseConfigured()) return mockDataSource;

  // Dynamic import keeps firebase-admin out of the graph until it's needed.
  const [{ getViewer }, { FirebaseDataSource }] = await Promise.all([
    import("./auth/session"),
    import("./firebase/data-source"),
  ]);
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  return new FirebaseDataSource(viewer);
}

// --- Mock implementation (dev) ---------------------------------------------

class MockDataSource implements DataSource {
  async getInterns(seasonYear: number): Promise<InternRow[]> {
    return mockEnrollments
      .filter((e) => e.seasonYear === seasonYear)
      .map((enrollment) => join(enrollment))
      .filter((r): r is InternRow => r !== null);
  }

  async getInternDetail(
    internId: string,
    seasonYear: number
  ): Promise<InternDetail | null> {
    const enrollment = mockEnrollments.find(
      (e) => e.internId === internId && e.seasonYear === seasonYear
    );
    const intern = mockInterns.find((i) => i.id === internId);
    if (!enrollment || !intern) return null;
    const family = mockFamilies.find((f) => f.id === intern.familyId)!;
    const siblings = mockInterns.filter(
      (i) => i.familyId === intern.familyId && i.id !== intern.id
    );
    const base = join(enrollment)!;
    return { ...base, family, siblings };
  }

  async getCoaches(seasonYear: number): Promise<Coach[]> {
    return mockCoaches.filter((c) => c.seasonYears.includes(seasonYear));
  }

  async getAllCoaches(): Promise<Coach[]> {
    return mockCoaches;
  }

  async getWorksites(seasonYear: number): Promise<Worksite[]> {
    return mockWorksites.filter((w) => w.activeSeasons.includes(seasonYear));
  }
}

function join(enrollment: Enrollment): InternRow | null {
  const intern = mockInterns.find((i) => i.id === enrollment.internId);
  if (!intern) return null;
  const coach = mockCoaches.find((c) => c.id === enrollment.coachId);
  const worksite = mockWorksites.find((w) => w.id === enrollment.worksiteId);
  return {
    intern,
    enrollment,
    coachName: coach?.name ?? null,
    worksiteName: worksite?.name ?? null,
  };
}

const mockDataSource = new MockDataSource();

export type { DataSource, InternRow, InternDetail } from "./data-source.types";
