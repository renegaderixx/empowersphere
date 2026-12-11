import { Role } from "./types";

// ============================================================================
// Role-Based Access Control — the "need to know" policy.
// This is the SHAPE of the rules. In production these same predicates get
// mirrored into Firestore Security Rules (or Postgres RLS) so they're enforced
// on the server, not just hidden in the UI. Never trust the client alone.
// ============================================================================

export type Capability =
  | "view_own_child" //  parent -> their kids only
  | "view_assigned_roster" //  coach -> their cohort
  | "view_worksite_roster" //  partner -> interns at their site
  | "view_medical" //  medical/allergy fields
  | "view_legal_documents" //  tax, foster, 1040, SSN scans
  | "assign_interns" //  bulk assign coach/worksite
  | "override_document_hardstop" //  leadership bypass
  | "clear_absence" //  reset the 3-absence trigger
  | "approve_termination"
  | "archive_season"
  | "manage_worksites"
  | "upload_intern_photo"; //  coarse gate; per-intern check done in the action

const MATRIX: Record<Role, Capability[]> = {
  PARENT: ["view_own_child", "upload_intern_photo"],
  PARTNER: ["view_worksite_roster"],
  COACH: ["view_assigned_roster", "view_medical", "assign_interns", "upload_intern_photo"],
  LEADERSHIP: [
    "view_assigned_roster",
    "view_worksite_roster",
    "view_medical",
    "view_legal_documents",
    "assign_interns",
    "override_document_hardstop",
    "clear_absence",
    "approve_termination",
    "archive_season",
    "manage_worksites",
    "upload_intern_photo",
  ],
  ADMIN: [
    "view_assigned_roster",
    "view_worksite_roster",
    "view_medical",
    "view_legal_documents",
    "assign_interns",
    "override_document_hardstop",
    "clear_absence",
    "approve_termination",
    "archive_season",
    "manage_worksites",
    "upload_intern_photo",
  ],
};

export function can(role: Role, capability: Capability): boolean {
  return MATRIX[role].includes(capability);
}
