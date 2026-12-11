import Link from "next/link";
import { notFound } from "next/navigation";
import { SafetyBanner } from "@/components/SafetyBanner";
import { StatusPill } from "@/components/Indicators";
import { Avatar } from "@/components/Avatar";
import { PhotoUpload } from "@/components/PhotoUpload";
import { CURRENT_SEASON, resolveDataSource } from "@/lib/data-layer";
import { getViewer } from "@/lib/auth/session";
import { can } from "@/lib/rbac";
import { BucketState } from "@/lib/types";

export const dynamic = "force-dynamic";

// ---- small helpers ---------------------------------------------------------
function initials(first: string, last: string) {
  return ((first[0] ?? "") + (last[0] ?? "")).toUpperCase();
}
function ageFrom(dobISO: string): number | null {
  if (!dobISO) return null;
  const d = new Date(dobISO);
  if (isNaN(d.getTime())) return null;
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a--;
  return a;
}
const BUCKET_LABEL: Record<BucketState, string> = {
  COMPLETE: "Complete",
  PENDING: "Pending",
  MISSING: "Missing",
};
function bucketVar(s: BucketState) {
  return s === "COMPLETE" ? "var(--ok)" : s === "PENDING" ? "var(--warn)" : "var(--safety)";
}

export default async function InternProfile({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ season?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const season = Number(sp.season) || CURRENT_SEASON;
  const db = await resolveDataSource();
  const detail = await db.getInternDetail(id, season);
  if (!detail) notFound();
  const viewer = await getViewer();
  const canEditPhoto = viewer ? can(viewer.role, "upload_intern_photo") : false;

  const { intern, enrollment, family, siblings, coachName, worksiteName } = detail;
  const fullName = `${intern.firstName} ${intern.lastName}`;
  const age = ageFrom(intern.dob);
  const hasMed =
    intern.health.allergies.length > 0 || intern.health.medicalConditions.length > 0;

  // ---- readiness verdict: the case-file headline -------------------------
  const buckets: [string, BucketState][] = [
    ["Identity", enrollment.documents.identity],
    ["Income verification", enrollment.documents.income],
    ["Program consents", enrollment.documents.consents],
  ];
  const missing = buckets.filter(([, s]) => s !== "COMPLETE");
  const cleared = missing.length === 0;

  // at-a-glance chips
  const chips = [
    age != null ? { k: "Age", v: String(age) } : null,
    intern.grade ? { k: "Grade", v: intern.grade } : null,
    enrollment.shift ? { k: "Shift", v: enrollment.shift } : null,
    { k: "Funding", v: enrollment.fundingType },
  ].filter(Boolean) as { k: string; v: string }[];

  return (
    <div className="pf">
      <Link href={`/?season=${season}`} className="backlink">
        ← Operations
      </Link>

      <SafetyBanner health={intern.health} internName={intern.firstName} />

      {/* ---- case-file hero ---- */}
      <header className="pf-hero">
        <div className="pf-hero-photo">
          <Avatar
            photoUrl={intern.photoUrl}
            gender={intern.gender}
            med={hasMed}
            size={64}
            radius={14}
            alt={fullName}
          />
          {canEditPhoto && (
            <PhotoUpload internId={intern.id} hasPhoto={!!intern.photoUrl} />
          )}
        </div>
        <div className="pf-hero-main">
          <div className="pf-hero-top">
            <h1>{fullName}</h1>
            <StatusPill status={enrollment.status} />
          </div>
          <div className="pf-hero-sub">
            <span className="id">{intern.id}</span>
            <span className="pf-dot">·</span>
            <span className="id">Season {season}</span>
          </div>
          <div className="pf-chips">
            {chips.map((c) => (
              <span className="pf-chip" key={c.k}>
                <span className="pf-chip-k">{c.k}</span>
                <span className="pf-chip-v">{c.v}</span>
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* ---- readiness verdict ---- */}
      <div className={`pf-verdict ${cleared ? "go" : "stop"}`}>
        <span className="pf-verdict-mark">{cleared ? "✓" : "!"}</span>
        <div>
          <div className="pf-verdict-head">
            {cleared ? "Cleared for placement" : "Not cleared for placement"}
          </div>
          <div className="pf-verdict-sub">
            {cleared
              ? "All required documents are on file."
              : `Outstanding: ${missing.map(([l]) => l.toLowerCase()).join(", ")}.`}
          </div>
        </div>
      </div>

      <div className="pf-grid">
        {/* ============ main column ============ */}
        <div className="pf-main">
          <section className="pf-card">
            <h3 className="pf-card-h">Compliance</h3>
            {buckets.map(([label, state]) => (
              <div className="pf-doc" key={label}>
                <span className="pf-doc-label">{label}</span>
                <span className="pf-doc-right">
                  <span className="pf-track">
                    <span
                      className="pf-track-fill"
                      style={{
                        background: bucketVar(state),
                        width: state === "COMPLETE" ? "100%" : state === "PENDING" ? "50%" : "12%",
                      }}
                    />
                  </span>
                  <span className="pf-doc-state" style={{ color: bucketVar(state) }}>
                    {BUCKET_LABEL[state]}
                  </span>
                </span>
              </div>
            ))}
            {enrollment.temporaryClearance && (
              <p className="pf-note">
                New-hire temporary clearance — first paystub due{" "}
                {enrollment.clearanceDueDate}. Placement stays gated until income
                clears or leadership overrides.
              </p>
            )}
          </section>

          <section className="pf-card">
            <h3 className="pf-card-h">Placement</h3>
            <div className="pf-kv">
              <div className="pf-kv-row">
                <span className="pf-kv-k">Coach</span>
                <span className="pf-kv-v">{coachName ?? <em>Unassigned</em>}</span>
              </div>
              <div className="pf-kv-row">
                <span className="pf-kv-k">Worksite</span>
                <span className="pf-kv-v">{worksiteName ?? <em>Unassigned</em>}</span>
              </div>
              <div className="pf-kv-row">
                <span className="pf-kv-k">Shift</span>
                <span className="pf-kv-v">{enrollment.shift ?? "—"}</span>
              </div>
              <div className="pf-kv-row">
                <span className="pf-kv-k">Funding</span>
                <span className="pf-kv-v">{enrollment.fundingType}</span>
              </div>
            </div>
          </section>

          <section className="pf-card">
            <h3 className="pf-card-h">About</h3>
            <div className="pf-kv">
              <div className="pf-kv-row">
                <span className="pf-kv-k">Date of birth</span>
                <span className="pf-kv-v id">{intern.dob || "—"}</span>
              </div>
              <div className="pf-kv-row">
                <span className="pf-kv-k">School</span>
                <span className="pf-kv-v">
                  {intern.school || "—"}
                  {intern.grade ? ` · Grade ${intern.grade}` : ""}
                </span>
              </div>
              <div className="pf-kv-row">
                <span className="pf-kv-k">IEP</span>
                <span className="pf-kv-v">
                  {intern.iep ? (
                    <span className="pf-flag">Yes — flagged for coach review</span>
                  ) : (
                    "No"
                  )}
                </span>
              </div>
            </div>
            {intern.interests.length > 0 && (
              <>
                <div className="pf-subhead">Career interests</div>
                <div className="pf-tags">
                  {intern.interests.map((t) => (
                    <span className="pf-tag" key={t}>
                      {t}
                    </span>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>

        {/* ============ side rail ============ */}
        <aside className="pf-rail">
          <section className="pf-card">
            <h3 className="pf-card-h">Attendance</h3>
            <div className="pf-att">
              <div className="pf-att-dots">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`pf-att-dot ${i < enrollment.absenceCount ? "used" : ""} ${
                      enrollment.absenceCount >= 3 ? "hot" : ""
                    }`}
                  />
                ))}
              </div>
              <div className="pf-att-count">
                <span className={`id ${enrollment.absenceCount >= 3 ? "hot" : ""}`}>
                  {enrollment.absenceCount}
                </span>{" "}
                of 3 absences
              </div>
            </div>
            {enrollment.absenceCount >= 3 && (
              <p className="pf-note">
                Threshold reached — under leadership review. The system does not
                terminate on its own.
              </p>
            )}
          </section>

          <section className="pf-card">
            <h3 className="pf-card-h">Guardian</h3>
            <div className="pf-contact">
              <div className="pf-contact-name">{family.guardianName || "—"}</div>
              {family.phone && (
                <a className="pf-contact-line" href={`tel:${family.phone}`}>
                  {family.phone}
                </a>
              )}
              {family.email && (
                <a className="pf-contact-line" href={`mailto:${family.email}`}>
                  {family.email}
                </a>
              )}
              {(family.address1 || family.city) && (
                <div className="pf-contact-line muted">
                  {family.address1}
                  {family.address1 && (family.city || family.zip) ? ", " : ""}
                  {family.city} {family.zip}
                </div>
              )}
            </div>
            {family.emergencyContacts.length > 0 && (
              <>
                <div className="pf-subhead">Emergency contact</div>
                {family.emergencyContacts.map((ec, i) => (
                  <div className="pf-contact" key={i}>
                    <div className="pf-contact-name">
                      {ec.name}{" "}
                      {ec.relationship && (
                        <span className="id">· {ec.relationship}</span>
                      )}
                    </div>
                    {ec.phone && (
                      <a className="pf-contact-line" href={`tel:${ec.phone}`}>
                        {ec.phone}
                      </a>
                    )}
                  </div>
                ))}
              </>
            )}
          </section>

          {siblings.length > 0 && (
            <section className="pf-card">
              <h3 className="pf-card-h">Family · {siblings.length + 1} enrolled</h3>
              {siblings.map((s) => {
                const sMed =
                  s.health.allergies.length > 0 ||
                  s.health.medicalConditions.length > 0;
                return (
                  <Link
                    className="pf-sib"
                    key={s.id}
                    href={`/interns/${s.id}?season=${season}`}
                  >
                    <Avatar
                      gender={s.gender}
                      med={sMed}
                      size={30}
                      radius={8}
                      alt=""
                    />
                    <span className="pf-sib-name">
                      {s.firstName} {s.lastName}
                    </span>
                    <span className="pf-sib-go">→</span>
                  </Link>
                );
              })}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
