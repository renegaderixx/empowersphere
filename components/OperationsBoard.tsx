"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { InternRow } from "@/lib/data-source.types";
import { Coach, Worksite } from "@/lib/types";
import { hasOpenSlots } from "@/lib/rules";
import { ComplianceBuckets, StatusPill } from "./Indicators";

export function OperationsBoard({
  rows,
  coaches,
  worksites,
  season,
}: {
  rows: InternRow[];
  coaches: Coach[];
  worksites: Worksite[];
  season: number;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [assignTarget, setAssignTarget] = useState("");
  const [flash, setFlash] = useState<string | null>(null);

  // Triage counts drive the action rail.
  const counts = useMemo(() => {
    let missingDocs = 0;
    let readyToAssign = 0;
    let underReview = 0;
    for (const r of rows) {
      const d = r.enrollment.documents;
      if (d.identity !== "COMPLETE" || d.income === "MISSING" || d.consents !== "COMPLETE")
        missingDocs++;
      if (r.enrollment.status === "READY_TO_ASSIGN") readyToAssign++;
      if (r.enrollment.status === "UNDER_REVIEW_ATTENDANCE") underReview++;
    }
    return { missingDocs, readyToAssign, underReview };
  }, [rows]);

  const openWorksites = worksites.filter(hasOpenSlots);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) =>
      prev.size === rows.length ? new Set() : new Set(rows.map((r) => r.intern.id))
    );
  }

  function runBulkAssign() {
    if (!assignTarget || selected.size === 0) return;
    // In production this is a batched write of coach_id / worksite_id across
    // every selected enrollment. Here we confirm the action.
    const name =
      coaches.find((c) => c.id === assignTarget)?.name ??
      worksites.find((w) => w.id === assignTarget)?.name ??
      assignTarget;
    setFlash(`Assigned ${selected.size} intern(s) to ${name}.`);
    setSelected(new Set());
    setAssignTarget("");
    setTimeout(() => setFlash(null), 3500);
  }

  return (
    <>
      <div className="rail">
        <div className="railcard alert">
          <div className="n">{counts.missingDocs}</div>
          <div className="lbl">Action required · missing documents</div>
        </div>
        <div className="railcard">
          <div className="n">{counts.readyToAssign}</div>
          <div className="lbl">Ready to assign</div>
        </div>
        <div className="railcard">
          <div className="n">{counts.underReview}</div>
          <div className="lbl">Attendance review</div>
        </div>
      </div>

      {flash && (
        <div className="submit-ok" style={{ marginBottom: 16 }}>
          {flash}
        </div>
      )}

      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th style={{ width: 34 }}>
                <input
                  type="checkbox"
                  checked={selected.size === rows.length && rows.length > 0}
                  onChange={toggleAll}
                  aria-label="Select all"
                />
              </th>
              <th>Intern</th>
              <th>Status</th>
              <th>Docs</th>
              <th>Coach</th>
              <th>Worksite</th>
              <th>Abs.</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const hasMed =
                r.intern.health.allergies.length > 0 ||
                r.intern.health.medicalConditions.length > 0;
              return (
                <tr key={r.intern.id} className="selectable">
                  <td>
                    <input
                      type="checkbox"
                      checked={selected.has(r.intern.id)}
                      onChange={() => toggle(r.intern.id)}
                      aria-label={`Select ${r.intern.firstName}`}
                    />
                  </td>
                  <td>
                    <div className="namecell">
                      <span
                        className={`med-dot ${hasMed ? "" : "hidden"}`}
                        title="Medical alert on file"
                      />
                      <Link
                        href={`/interns/${r.intern.id}?season=${season}`}
                        className="linkname"
                      >
                        {r.intern.firstName} {r.intern.lastName}
                      </Link>
                    </div>
                    <span className="id">{r.intern.id}</span>
                  </td>
                  <td>
                    <StatusPill status={r.enrollment.status} />
                  </td>
                  <td>
                    <ComplianceBuckets b={r.enrollment.documents} />
                  </td>
                  <td>{r.coachName ?? <span className="id">—</span>}</td>
                  <td>{r.worksiteName ?? <span className="id">—</span>}</td>
                  <td>
                    <span
                      className="id"
                      style={{
                        color:
                          r.enrollment.absenceCount >= 3
                            ? "var(--safety)"
                            : undefined,
                        fontWeight: r.enrollment.absenceCount >= 3 ? 700 : 400,
                      }}
                    >
                      {r.enrollment.absenceCount}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected.size > 0 && (
        <div className="bulkbar">
          <span className="count">{selected.size}</span> selected
          <select
            value={assignTarget}
            onChange={(e) => setAssignTarget(e.target.value)}
          >
            <option value="">Assign to…</option>
            <optgroup label="Coach">
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Worksite (open slots)">
              {openWorksites.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.totalPositions - w.filledPositions} open)
                </option>
              ))}
            </optgroup>
          </select>
          <button
            className="btn primary"
            onClick={runBulkAssign}
            disabled={!assignTarget}
          >
            Confirm assignment
          </button>
          <button className="btn" onClick={() => setSelected(new Set())}>
            Clear
          </button>
        </div>
      )}
    </>
  );
}
