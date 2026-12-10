// Server-safe avatar: renders the uploaded photo if present, otherwise a clean
// male / female / neutral silhouette based on gender. Grayscale to match the
// app; picks up a red ring when there's a medical alert.

function classifyGender(gender?: string): "male" | "female" | "neutral" {
  const g = (gender ?? "").trim().toLowerCase();
  if (g.startsWith("m")) return "male";
  if (g.startsWith("f") || g.startsWith("w")) return "female";
  return "neutral";
}

function Silhouette({ kind }: { kind: "male" | "female" | "neutral" }) {
  const common = {
    viewBox: "0 0 64 64",
    width: "70%",
    height: "70%",
    "aria-hidden": true as const,
    style: { color: "var(--ink-3)" },
  };
  if (kind === "female") {
    return (
      <svg {...common}>
        {/* hair frame */}
        <path
          d="M18 27C18 14 46 14 46 27c0 6-2 9-2 9l-3-13c-3-4-15-4-18 0l-3 13s-2-3-2-9Z"
          fill="currentColor"
          opacity="0.5"
        />
        <circle cx="32" cy="25" r="10.5" fill="currentColor" />
        <path
          d="M16 58c0-11 8-17 16-17s16 6 16 17Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (kind === "male") {
    return (
      <svg {...common}>
        <circle cx="32" cy="24" r="12" fill="currentColor" />
        <path d="M12 58c0-13 9-19 20-19s20 6 20 19Z" fill="currentColor" />
      </svg>
    );
  }
  // neutral
  return (
    <svg {...common}>
      <circle cx="32" cy="24" r="11" fill="currentColor" />
      <path d="M14 58c0-12 8-18 18-18s18 6 18 18Z" fill="currentColor" />
    </svg>
  );
}

export function Avatar({
  photoUrl,
  gender,
  size = 60,
  radius = 14,
  med = false,
  alt = "",
}: {
  photoUrl?: string;
  gender?: string;
  size?: number;
  radius?: number;
  med?: boolean;
  alt?: string;
}) {
  const box: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: radius,
    flex: "none",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "var(--wash)",
    border: med ? "1px solid var(--safety)" : "1px solid var(--line-2)",
    boxShadow: med ? "0 0 0 3px var(--safety-wash)" : undefined,
  };
  return (
    <div style={box}>
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={alt}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <Silhouette kind={classifyGender(gender)} />
      )}
    </div>
  );
}
