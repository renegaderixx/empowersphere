import {
  DocumentBucketState,
  Enrollment,
  IncomeStatus,
  Worksite,
} from "./types";

// ============================================================================
// The rule engine. This is the "system handles the document talk" logic —
// the part that takes negotiation away from your staff.
// ============================================================================

// ---- Hard-stop: can this application even be submitted? ---------------------
// Required income documents flex by declared status (dynamic requirements,
// not 49 manual toggles).
export function requiredIncomeDocs(status: IncomeStatus): string[] {
  switch (status) {
    case "EMPLOYED":
      return ["Paystub (x3) or W-2"];
    case "GOV_ASSISTANCE":
      return ["Benefit / Award Letter (dated within 30 days)"];
    case "NO_INCOME":
      return ["Notarized No-Income Attestation"];
    case "NEW_HIRE":
      return ["Signed Employer Letter", "Paystub Promise Agreement"];
  }
}

export interface HardStopResult {
  canSubmit: boolean;
  missing: string[];
}

// Client blocks submit; the server re-checks this exact predicate before it
// will write status = APPLIED. Two gates, same rule.
export function evaluateHardStop(
  buckets: DocumentBucketState,
  incomeStatus: IncomeStatus
): HardStopResult {
  const missing: string[] = [];
  if (buckets.identity !== "COMPLETE")
    missing.push("Identity docs (Birth Certificate, SSN Card, School ID)");
  if (buckets.consents !== "COMPLETE")
    missing.push("Program Consents (Media, Field Trip, Placement)");
  if (buckets.income === "MISSING")
    missing.push(...requiredIncomeDocs(incomeStatus));

  return { canSubmit: missing.length === 0, missing };
}

// ---- 30-day income date validator ------------------------------------------
export function isWithin30Days(docDateISO: string, now = new Date()): boolean {
  const docDate = new Date(docDateISO);
  const ageMs = now.getTime() - docDate.getTime();
  const days = ageMs / (1000 * 60 * 60 * 24);
  return days >= 0 && days <= 30;
}

// ---- Attendance: the 3-absence review trigger ------------------------------
// NOT auto-termination. Spec is explicit: 3 -> UNDER_REVIEW, leadership decides.
export function applyAbsence(e: Enrollment): Enrollment {
  const absenceCount = e.absenceCount + 1;
  const status =
    absenceCount >= 3 && e.status === "ACTIVE"
      ? "UNDER_REVIEW_ATTENDANCE"
      : e.status;
  return { ...e, absenceCount, status };
}

// ---- Worksite capacity gate ------------------------------------------------
export function hasOpenSlots(w: Worksite): boolean {
  return w.filledPositions < w.totalPositions;
}
