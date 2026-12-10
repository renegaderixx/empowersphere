"use client";

import { useMemo, useState } from "react";
import { IncomeStatus } from "@/lib/types";
import { evaluateHardStop, requiredIncomeDocs } from "@/lib/rules";

const INCOME_OPTIONS: { value: IncomeStatus; label: string }[] = [
  { value: "EMPLOYED", label: "Employed (long-term)" },
  { value: "GOV_ASSISTANCE", label: "Government assistance (SSI / ADC / Unemployment)" },
  { value: "NO_INCOME", label: "No income" },
  { value: "NEW_HIRE", label: "New hire (no paystub yet)" },
];

export default function ApplyPage() {
  const [incomeStatus, setIncomeStatus] = useState<IncomeStatus>("EMPLOYED");
  const [identity, setIdentity] = useState(false);
  const [income, setIncome] = useState(false);
  const [consents, setConsents] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(
    () =>
      evaluateHardStop(
        {
          identity: identity ? "COMPLETE" : "MISSING",
          income: income ? "COMPLETE" : "MISSING",
          consents: consents ? "COMPLETE" : "MISSING",
        },
        incomeStatus
      ),
    [identity, income, consents, incomeStatus]
  );

  return (
    <div style={{ paddingTop: 32 }}>
      <div className="eyebrow">Intake</div>
      <h1 className="page">Intern application</h1>
      <p className="sub">
        The submit button stays locked until every required document is
        attached. Staff never have to have the &ldquo;you&rsquo;re missing
        paperwork&rdquo; conversation — the system holds the line.
      </p>

      <div className="panel form-panel">
        <div className="field">
          <label htmlFor="income">Household income status</label>
          <select
            id="income"
            value={incomeStatus}
            onChange={(e) => {
              setIncomeStatus(e.target.value as IncomeStatus);
              setIncome(false);
              setSubmitted(false);
            }}
          >
            {INCOME_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <p className="note">
            Required income documents change with this selection —{" "}
            {requiredIncomeDocs(incomeStatus).join(", ")}. No manual toggles.
          </p>
        </div>

        <div className="field">
          <label>Document checklist</label>
          <label className="doc-check">
            <input
              type="checkbox"
              checked={identity}
              onChange={(e) => {
                setIdentity(e.target.checked);
                setSubmitted(false);
              }}
            />
            Identity — Birth Certificate, SSN Card, School ID
          </label>
          <label className="doc-check">
            <input
              type="checkbox"
              checked={income}
              onChange={(e) => {
                setIncome(e.target.checked);
                setSubmitted(false);
              }}
            />
            Income — {requiredIncomeDocs(incomeStatus).join(" / ")}
          </label>
          <label className="doc-check">
            <input
              type="checkbox"
              checked={consents}
              onChange={(e) => {
                setConsents(e.target.checked);
                setSubmitted(false);
              }}
            />
            Consents — Media Release, Field Trip, Placement
          </label>
        </div>

        {!result.canSubmit && (
          <div className="hardstop-msg">
            <b>Submission blocked.</b> Upload these to continue:
            <ul>
              {result.missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        <button
          className="btn primary"
          disabled={!result.canSubmit}
          onClick={() => setSubmitted(true)}
        >
          Submit application
        </button>

        {submitted && result.canSubmit && (
          <div className="submit-ok">
            Application received. It enters the review queue and Program
            Administration is notified. The family gets an automated
            confirmation.
          </div>
        )}

        <p className="note" style={{ marginTop: 18 }}>
          Leadership override exists for legitimate delays and is logged to the
          audit trail with a required justification — not shown on this public
          intake screen.
        </p>
      </div>
    </div>
  );
}
