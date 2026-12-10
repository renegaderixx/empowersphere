// ============================================================================
// EmpowerCampus — core data model
// Every entity here maps 1:1 to a collection/table in the eventual backend.
// The spec's "family_id / intern_id / assignment" separation is enforced by
// these types so duplicate accounts and shared-contact problems can't recur.
// ============================================================================

export type Role = "PARENT" | "PARTNER" | "COACH" | "LEADERSHIP" | "ADMIN";

// Permanent identity. Never rebuilt season to season.
export interface Family {
  id: string;
  guardianName: string;
  guardianRelationship: string;
  phone: string;
  email: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  householdSize: number;
  annualIncome: number | null;
  emergencyContacts: EmergencyContact[];
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

// Permanent identity for the young person. Follows them across every season.
export interface Intern {
  id: string;
  familyId: string; // links siblings under one household
  firstName: string;
  middleName?: string;
  lastName: string;
  dob: string; // ISO date
  gender?: string;
  school?: string;
  grade?: string;
  iep: boolean;
  // Slow-changing safety data lives on the permanent record, not the season.
  health: HealthAlerts;
  interests: string[];
  photoUrl?: string; // populated on detail fetch from interns/{id}/media/photo
}

export interface HealthAlerts {
  allergies: string[];
  medicalConditions: string[];
  emergencyMedication?: string; // "EpiPen", "Inhaler", "None"
}

// Seasonal participation. One per intern per year. Assignments, attendance,
// funding, and compliance all hang off THIS, not the permanent record.
export type EnrollmentStatus =
  | "APPLIED"
  | "REGISTRATION_INCOMPLETE"
  | "READY_TO_ASSIGN"
  | "ACTIVE"
  | "UNDER_REVIEW_ATTENDANCE"
  | "TERMINATED"
  | "ARCHIVED";

export type FundingType = "STIPEND" | "WAGE" | "UNFUNDED";

export type IncomeStatus =
  | "EMPLOYED"
  | "NO_INCOME"
  | "GOV_ASSISTANCE"
  | "NEW_HIRE";

export interface Enrollment {
  id: string;
  internId: string;
  seasonYear: number; // 2026, 2027...
  status: EnrollmentStatus;
  coachId: string | null;
  worksiteId: string | null;
  shift: "AM" | "PM" | "FULL" | null;
  fundingType: FundingType;
  incomeStatus: IncomeStatus;
  absenceCount: number;
  documents: DocumentBucketState;
  temporaryClearance: boolean; // "New Hire" 30-day paystub grace
  clearanceDueDate?: string;
}

// The 49-document mess, collapsed into 3 buckets per the spec.
export type BucketState = "COMPLETE" | "PENDING" | "MISSING";

export interface DocumentBucketState {
  identity: BucketState; // birth cert, SSN card, school ID
  income: BucketState; // paystubs / W2 / award letter / attestation
  consents: BucketState; // media release, field trip, placement
}

export interface Worksite {
  id: string;
  name: string;
  contactName: string;
  contactPhone: string;
  isVEC: boolean; // fixed-slot 14-15 site vs dynamic partner site
  totalPositions: number;
  filledPositions: number;
  activeSeasons: number[];
  address1?: string;
  city?: string;
  zip?: string;
}

export interface Coach {
  id: string;
  name: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  employment: "SEASONAL" | "YEAR_ROUND"; // seasonal auto-expires; year-round persists
  seasonYears: number[];
  email?: string; // set when a login is linked
  uid?: string; // Firebase Auth uid, set when a login exists (enables revoke)
}

// Every leadership override is logged. This is the liability trail.
export interface AuditEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  internId?: string;
  timestamp: string;
  justification: string;
}
