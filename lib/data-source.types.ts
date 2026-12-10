import { Coach, Enrollment, Family, Intern, Worksite } from "./types";

// ============================================================================
// DATA LAYER SEAM — pure types only.
// Client components import InternRow/InternDetail from here so nothing drags
// firebase-admin into the browser bundle. Runtime implementations live in
// lib/data-layer.ts (mock) and lib/firebase/data-source.ts (Firestore).
// ============================================================================

export interface DataSource {
  getInterns(seasonYear: number): Promise<InternRow[]>;
  getInternDetail(
    internId: string,
    seasonYear: number
  ): Promise<InternDetail | null>;
  getCoaches(seasonYear: number): Promise<Coach[]>;
  getAllCoaches(): Promise<Coach[]>;
  getWorksites(seasonYear: number): Promise<Worksite[]>;
}

// Joined view used by the dashboard table and profile.
export interface InternRow {
  intern: Intern;
  enrollment: Enrollment;
  coachName: string | null;
  worksiteName: string | null;
}

export interface InternDetail extends InternRow {
  family: Family;
  siblings: Intern[];
}
