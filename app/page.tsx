import Link from "next/link";
import { OperationsBoard } from "@/components/OperationsBoard";
import { CURRENT_SEASON, resolveDataSource } from "@/lib/data-layer";

export const dynamic = "force-dynamic";

// Seasons available in the switcher. Add years here as they come.
const SEASONS = [2026, 2025];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string }>;
}) {
  const sp = await searchParams;
  const parsed = Number(sp.season);
  const season = SEASONS.includes(parsed) ? parsed : CURRENT_SEASON;

  const db = await resolveDataSource();
  const [rows, coaches, worksites] = await Promise.all([
    db.getInterns(season),
    db.getCoaches(season),
    db.getWorksites(season),
  ]);

  return (
    <div style={{ paddingTop: 32 }}>
      <div className="eyebrow">Summer operations</div>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <h1 className="page">What needs you today</h1>
        <div className="season-switch">
          {SEASONS.map((y) => (
            <Link
              key={y}
              href={`/?season=${y}`}
              className={`season-pill ${y === season ? "on" : ""}`}
            >
              {y}
            </Link>
          ))}
        </div>
      </div>
      <p className="sub">
        {rows.length} intern{rows.length === 1 ? "" : "s"} in season {season}.
        {season < CURRENT_SEASON
          ? " Archived roster — historical."
          : " Prior years are archived out of this view."}
      </p>
      <OperationsBoard
        rows={rows}
        coaches={coaches}
        worksites={worksites}
        season={season}
      />
    </div>
  );
}
