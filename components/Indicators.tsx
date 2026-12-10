import { DocumentBucketState, EnrollmentStatus } from "@/lib/types";

const STATUS_META: Record<
  EnrollmentStatus,
  { label: string; cls: string }
> = {
  APPLIED: { label: "Applied", cls: "" },
  REGISTRATION_INCOMPLETE: { label: "Registration incomplete", cls: "stop" },
  READY_TO_ASSIGN: { label: "Ready to assign", cls: "ok" },
  ACTIVE: { label: "Active", cls: "ok" },
  UNDER_REVIEW_ATTENDANCE: { label: "Under review · attendance", cls: "warn" },
  TERMINATED: { label: "Terminated", cls: "stop" },
  ARCHIVED: { label: "Archived", cls: "" },
};

export function StatusPill({ status }: { status: EnrollmentStatus }) {
  const meta = STATUS_META[status];
  return (
    <span className={`pill ${meta.cls}`}>
      <span className="d" />
      {meta.label}
    </span>
  );
}

// Three-segment compliance readout: identity | income | consents.
export function ComplianceBuckets({ b }: { b: DocumentBucketState }) {
  return (
    <div className="buckets" title="Identity · Income · Consents">
      <div className={`bucket ${b.identity}`} />
      <div className={`bucket ${b.income}`} />
      <div className={`bucket ${b.consents}`} />
    </div>
  );
}
