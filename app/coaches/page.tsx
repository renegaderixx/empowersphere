import { redirect } from "next/navigation";
import { CoachManager } from "@/components/CoachManager";
import { CURRENT_SEASON, resolveDataSource } from "@/lib/data-layer";
import { getViewer } from "@/lib/auth/session";
import { can } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function CoachesPage() {
  // Gate the whole page to admins/leadership.
  const viewer = await getViewer();
  if (viewer && !can(viewer.role, "archive_season")) redirect("/");

  const db = await resolveDataSource();
  const coaches = await db.getAllCoaches();

  return (
    <div style={{ paddingTop: 32 }}>
      <div className="eyebrow">Staff</div>
      <h1 className="page">Coaches</h1>
      <p className="sub">
        Seasonal coaches expire at season close; year-round coaches persist.
        Returners are reactivated — never recreated — so their history stays
        attached.
      </p>
      <CoachManager coaches={coaches} currentSeason={CURRENT_SEASON} />
    </div>
  );
}
