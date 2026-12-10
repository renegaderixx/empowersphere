/**
 * Import CIViCORE partners into EmpowerCampus worksites.
 *
 * Collapses the site+shift+age-band "Partner Name" entries into base worksites
 * (so "Empowerment Network AM 16-21" and "Empowerment Network PM 14-15" become
 * one Empowerment Network site). Keeps active partners only; drops inactive and
 * junk. The base name matches what the participant import wrote as worksiteId,
 * so imported enrollments line up with these records.
 *
 *   npx tsx --env-file=.env.local scripts/import-worksites.ts <file.csv>
 *   npx tsx --env-file=.env.local scripts/import-worksites.ts <file.csv> --write
 *   --seasons=2025,2026   (default) seasons to mark the sites active in
 */
import { readFileSync } from "fs";
import { parse } from "csv-parse/sync";

const args = process.argv.slice(2);
const csvPath = args.find((a) => !a.startsWith("--"));
const WRITE = args.includes("--write");
const seasonArg = args.find((a) => a.startsWith("--seasons="));
const SEASONS = (seasonArg ? seasonArg.split("=")[1] : "2025,2026")
  .split(",")
  .map((s) => Number(s.trim()));

if (!csvPath) {
  console.error("Usage: tsx scripts/import-worksites.ts <file.csv> [--write]");
  process.exit(1);
}

const records: Record<string, string>[] = parse(readFileSync(csvPath, "utf8"), {
  columns: true,
  skip_empty_lines: true,
  relax_quotes: true,
  relax_column_count: true,
  trim: true,
});
console.log(`Read ${records.length} partner rows.`);

const g = (r: Record<string, string>, k: string) => (r[k] ?? "").trim();
const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

// Strip shift / age-band / admin suffix down to the base site name.
function baseName(name: string): string {
  return name
    .replace(/\b(AM|PM)\b/g, "")
    .replace(/\b\d{2}-\d{2}\b/g, "")
    .replace(/\bAdministrative\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Obvious non-worksites to drop even if not flagged inactive.
const JUNK = /^(no show|terminated|incommon|.*year round program)$/i;

interface Site {
  id: string;
  name: string;
  contactPhone: string;
  address1: string;
  city: string;
  zip: string;
  isVEC: boolean;
}

const sites = new Map<string, Site>();
let skippedInactive = 0;
let skippedJunk = 0;

for (const r of records) {
  if (g(r, "Inactive").toLowerCase() === "yes") {
    skippedInactive++;
    continue;
  }
  const raw = g(r, "Partner Name");
  const base = baseName(raw);
  if (!base || JUNK.test(base)) {
    skippedJunk++;
    continue;
  }
  const id = `site_${slug(base)}`;
  if (!sites.has(id)) {
    sites.set(id, {
      id,
      name: base,
      contactPhone: g(r, "Phone"),
      address1: g(r, "Address 1"),
      city: g(r, "City"),
      zip: g(r, "Zip Code"),
      // Empowerment Network runs the fixed 14-15 slot structure (the VEC role).
      isVEC: /empowerment network/i.test(base),
    });
  }
}

console.log("\n===== WORKSITE RESHAPE =====");
console.log(`Active partner rows kept, collapsed to ${sites.size} base worksites.`);
console.log(`  skipped — inactive: ${skippedInactive}`);
console.log(`  skipped — junk:     ${skippedJunk}`);
console.log("\n--- worksites ---");
for (const s of sites.values()) {
  console.log(
    `  ${s.name}${s.isVEC ? " (VEC)" : ""} — ${s.address1}, ${s.city} ${s.zip} — ${s.contactPhone}`
  );
}

if (!WRITE) {
  console.log("\nDRY RUN — nothing written. Re-run with --write to import.");
  process.exit(0);
}

(async () => {
  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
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
  const batch = db.batch();
  for (const s of sites.values()) {
    batch.set(
      db.collection("worksites").doc(s.id),
      {
        name: s.name,
        contactName: "",
        contactPhone: s.contactPhone,
        isVEC: s.isVEC,
        totalPositions: 30, // default capacity; edit per site later
        filledPositions: 0,
        activeSeasons: SEASONS,
        address1: s.address1,
        city: s.city,
        zip: s.zip,
      },
      { merge: true }
    );
  }
  await batch.commit();
  console.log(`\n✅ Wrote ${sites.size} worksites.`);
  process.exit(0);
})();
