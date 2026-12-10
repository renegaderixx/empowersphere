"use client";

import { useState, useTransition } from "react";
import { Coach } from "@/lib/types";
import {
  closeSeason,
  revokeAccess,
  setActive,
  setEmployment,
} from "@/lib/coach-actions";

export function CoachManager({
  coaches,
  currentSeason,
}: {
  coaches: Coach[];
  currentSeason: number;
}) {
  const [pending, start] = useTransition();
  const [flash, setFlash] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function run(id: string | null, fn: () => Promise<any>, msg?: string) {
    setBusyId(id);
    start(async () => {
      const res = await fn();
      setBusyId(null);
      if (msg) note(msg);
      if (res && res.ok === false && res.reason === "no-login")
        note("No login linked to that coach yet — nothing to revoke.");
    });
  }
  function note(m: string) {
    setFlash(m);
    setTimeout(() => setFlash(null), 3500);
  }

  const active = coaches.filter((c) => c.status === "ACTIVE");
  const inactive = coaches.filter((c) => c.status !== "ACTIVE");
  const seasonalActive = active.filter((c) => c.employment === "SEASONAL").length;

  return (
    <>
      {flash && <div className="submit-ok" style={{ marginBottom: 16 }}>{flash}</div>}

      <div className="coach-toolbar">
        <div className="note" style={{ margin: 0 }}>
          {active.length} active · {inactive.length} inactive · {seasonalActive}{" "}
          seasonal coaches will expire at season close
        </div>
        <button
          className="btn"
          disabled={pending || seasonalActive === 0}
          onClick={() =>
            run(
              null,
              () => closeSeason(),
              "Season closed — seasonal coaches set inactive."
            )
          }
        >
          Close season (expire seasonal)
        </button>
      </div>

      <CoachTable
        title="Active"
        rows={active}
        currentSeason={currentSeason}
        pending={pending}
        busyId={busyId}
        run={run}
      />
      {inactive.length > 0 && (
        <CoachTable
          title="Inactive"
          rows={inactive}
          currentSeason={currentSeason}
          pending={pending}
          busyId={busyId}
          run={run}
        />
      )}
    </>
  );
}

function CoachTable({
  title,
  rows,
  currentSeason,
  pending,
  busyId,
  run,
}: {
  title: string;
  rows: Coach[];
  currentSeason: number;
  pending: boolean;
  busyId: string | null;
  run: (id: string | null, fn: () => Promise<any>, msg?: string) => void;
}) {
  return (
    <>
      <h3 className="coach-section">{title}</h3>
      <div className="tablewrap" style={{ marginBottom: 24 }}>
        <table>
          <thead>
            <tr>
              <th>Coach</th>
              <th>Type</th>
              <th>Seasons</th>
              <th>Login</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const busy = pending && busyId === c.id;
              const isActive = c.status === "ACTIVE";
              return (
                <tr key={c.id}>
                  <td>
                    <span className="linkname">{c.name}</span>
                    {!isActive && (
                      <span className="id" style={{ marginLeft: 8 }}>
                        inactive
                      </span>
                    )}
                  </td>
                  <td>
                    <span
                      className={`pill ${c.employment === "YEAR_ROUND" ? "ok" : ""}`}
                    >
                      <span className="d" />
                      {c.employment === "YEAR_ROUND" ? "Year-round" : "Seasonal"}
                    </span>
                  </td>
                  <td>
                    <span className="id">
                      {c.seasonYears.length
                        ? c.seasonYears.join(", ")
                        : "—"}
                    </span>
                  </td>
                  <td>
                    <span className="id">{c.uid ? "linked" : "none"}</span>
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    {c.employment === "SEASONAL" ? (
                      <button
                        className="btn mini"
                        disabled={busy}
                        onClick={() =>
                          run(
                            c.id,
                            () => setEmployment(c.id, "YEAR_ROUND"),
                            `${c.name} promoted to year-round.`
                          )
                        }
                      >
                        Promote
                      </button>
                    ) : (
                      <button
                        className="btn mini"
                        disabled={busy}
                        onClick={() =>
                          run(
                            c.id,
                            () => setEmployment(c.id, "SEASONAL"),
                            `${c.name} set back to seasonal.`
                          )
                        }
                      >
                        Make seasonal
                      </button>
                    )}
                    {isActive ? (
                      <button
                        className="btn mini"
                        disabled={busy}
                        onClick={() =>
                          run(
                            c.id,
                            () => setActive(c.id, false, currentSeason),
                            `${c.name} disabled.`
                          )
                        }
                      >
                        Disable
                      </button>
                    ) : (
                      <button
                        className="btn mini primary"
                        disabled={busy}
                        onClick={() =>
                          run(
                            c.id,
                            () => setActive(c.id, true, currentSeason),
                            `${c.name} reactivated for ${currentSeason}.`
                          )
                        }
                      >
                        Reactivate
                      </button>
                    )}
                    <button
                      className="btn mini danger"
                      disabled={busy}
                      onClick={() => run(c.id, () => revokeAccess(c.id))}
                      title={
                        c.uid
                          ? "Disable their login immediately"
                          : "No login linked yet"
                      }
                    >
                      Revoke access
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
