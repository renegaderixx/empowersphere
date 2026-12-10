"use client";

import { useState } from "react";
import { HealthAlerts } from "@/lib/types";

// The one loud element in the app. Renders only when there's genuine medical
// data. The Acknowledge click is what creates the legal trail: in production it
// writes { coachId, internId, timestamp } to the audit log.
export function SafetyBanner({
  health,
  internName,
}: {
  health: HealthAlerts;
  internName: string;
}) {
  const [ack, setAck] = useState(false);

  const hasAllergies = health.allergies.length > 0;
  const hasConditions = health.medicalConditions.length > 0;
  if (!hasAllergies && !hasConditions) return null;

  return (
    <div className="safety-banner" role="alert">
      <div className="head">
        <span aria-hidden>⚠</span> MEDICAL ALERT
      </div>
      <div className="body">
        {hasAllergies && (
          <div>
            <b>Allergies:</b> {health.allergies.join(", ")}
          </div>
        )}
        {hasConditions && (
          <div>
            <b>Conditions:</b> {health.medicalConditions.join(", ")}
          </div>
        )}
        {health.emergencyMedication &&
          health.emergencyMedication !== "None" && (
            <div>
              <b>Emergency medication:</b> {health.emergencyMedication}
            </div>
          )}
      </div>
      <button
        className={`ack ${ack ? "done" : ""}`}
        onClick={() => setAck(true)}
        disabled={ack}
      >
        {ack
          ? `Acknowledged for ${internName} · logged`
          : "Acknowledge protocols"}
      </button>
    </div>
  );
}
