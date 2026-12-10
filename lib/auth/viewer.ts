import { Role } from "../types";

// ============================================================================
// The Viewer is who is looking. Resolved from the verified session cookie's
// custom claims. Every scoped query keys off this — a COACH only sees their
// coachId's roster, a PARENT only their familyId, a PARTNER only their site.
// ============================================================================

export interface Viewer {
  uid: string;
  email: string | null;
  role: Role;
  coachId?: string; // set when role === COACH
  familyId?: string; // set when role === PARENT
  worksiteId?: string; // set when role === PARTNER
}
