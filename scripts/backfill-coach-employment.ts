/**
 * Backfill `employment` on existing coach records.
 *   Administrators  -> YEAR_ROUND
 *   everyone else   -> SEASONAL
 *
 *   npx tsx --env-file=.env.local scripts/backfill-coach-employment.ts
 *   (add --write to actually apply; default is a dry run)
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const WRITE = process.argv.includes("--write");

// Administrators, read from the CIViCORE Users list (Security Profile column).
const ADMINS = [
  "Willie Barney",
  "Ellington Bass Sr",
  "Charles Carter",
  "Jonathan Chapman",
  "Richard Crichlow",
  "Brenda Esqueda",
  "Donald Harris",
  "Zander Kochen",
  "KrisShonda Levering",
  "Vicki Quaites-Ferris",
  "Raheem Sanders",
  "LaTonya Williams",
];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const adminSet = new Set(ADMINS.map(slug));

if (!getApps().length) {
  initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
}
const db = getFirestore();

(async () => {
  const snap = await db.collection("coaches").get();
  const updates: { id: string; name: string; employment: string }[] = [];
  for (const d of snap.docs) {
    const name = (d.data().name as string) ?? "";
    const employment = adminSet.has(slug(name)) ? "YEAR_ROUND" : "SEASONAL";
    updates.push({ id: d.id, name, employment });
  }

  const yr = updates.filter((u) => u.employment === "YEAR_ROUND");
  console.log(`${snap.size} coaches. Year-round: ${yr.length}, Seasonal: ${updates.length - yr.length}`);
  console.log("Year-round:", yr.map((u) => u.name).join(", ") || "(none)");

  if (!WRITE) {
    console.log("\nDRY RUN — re-run with --write to apply.");
    process.exit(0);
  }
  const batch = db.batch();
  updates.forEach((u) =>
    batch.set(db.collection("coaches").doc(u.id), { employment: u.employment }, { merge: true })
  );
  await batch.commit();
  console.log("\n✅ Employment backfilled.");
  process.exit(0);
})();
