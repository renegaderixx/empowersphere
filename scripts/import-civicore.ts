/**
 * Import a CIViCORE participant export into EmpowerCampus.
 *
 * Reshapes CIViCORE's flat one-row-per-person export into the EmpowerCampus
 * model: families / interns / enrollments, with medical routed to the
 * protected sensitive/health partition. Dedupes households by guardian
 * contact so siblings share a family. Filters to the seasons you want.
 *
 *   Dry run (default — writes NOTHING, just shows what would happen):
 *     npx tsx --env-file=.env.local scripts/import-civicore.ts <file.csv>
 *
 *   Real import (writes to Firestore — needs .env.local creds):
 *     npx tsx --env-file=.env.local scripts/import-civicore.ts <file.csv> --write
 *
 *   Options:
 *     --write            actually write to Firestore (default is dry run)
 *     --seasons=2025,2026 which cycles to keep (default 2025,2026)
 */
import { readFileSync } from "fs";
import { parse } from "csv-parse/sync";

// ---- args -------------------------------------------------------------------
const args = process.argv.slice(2);
const csvPath = args.find((a) => !a.startsWith("--"));
const WRITE = args.includes("--write");
const seasonArg = args.find((a) => a.startsWith("--seasons="));
const SEASONS = (seasonArg ? seasonArg.split("=")[1] : "2025,2026")
  .split(",")
  .map((s) => s.trim());

if (!csvPath) {
  console.error("Usage: tsx scripts/import-civicore.ts <file.csv> [--write] [--seasons=2025,2026]");
  process.exit(1);
}

// ---- read + parse -----------------------------------------------------------
const raw = readFileSync(csvPath, "utf8");
const records: Record<string, string>[] = parse(raw, {
  columns: true,
  skip_empty_lines: true,
  relax_quotes: true,
  relax_column_count: true,
  trim: true,
});
console.log(`Read ${records.length} rows from ${csvPath}`);

// ---- helpers ----------------------------------------------------------------
const g = (r: Record<string, string>, k: string) => (r[k] ?? "").trim();

// CIViCORE dates are MM/DD/YYYY -> ISO YYYY-MM-DD
function toISO(d: string): string {
  const m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return "";
  const [, mo, da, yr] = m;
  return `${yr}-${mo.padStart(2, "0")}-${da.padStart(2, "0")}`;
}

function normPhone(p: string): string {
  return p.replace(/\D/g, "");
}

const YesNo = (v: string) => /^yes$/i.test(v);

// Which season(s) is this person tied to? Prefer most-recent, fall back to
// the cycles-active list and accepted cycle.
function personSeasons(r: Record<string, string>): string[] {
  const blob = [
    g(r, "Most recent application"),
    g(r, "Application Cycles active in"),
    g(r, "Accepted Application Cycle"),
  ].join(" ");
  return SEASONS.filter((s) => blob.includes(s));
}

// A row is junk if it has no real name or is an obvious test/staff record.
function isJunk(r: Record<string, string>): boolean {
  const fn = g(r, "First Name");
  const ln = g(r, "Last Name");
  if (!fn || !ln) return true;
  const full = `${fn} ${ln}`.toLowerCase();
  if (full.includes("test")) return true;
  const email = g(r, "Email").toLowerCase();
  if (email.endsWith("@empoweromaha.com")) return true; // staff accounts
  return false;
}

// Career interests -> array
function interests(r: Record<string, string>): string[] {
  const set = new Set<string>();
  const careers = g(
    r,
    "What career areas would you be interested in or would like to learn more about?"
  );
  careers
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((s) => set.add(s));
  ["1st Job Interest", "2nd Job Interest", "3rd Job Interest"].forEach((k) => {
    const v = g(r, k);
    if (v) set.add(v);
  });
  return [...set].slice(0, 6);
}

// Document upload flags -> 3-bucket compliance state.
type Bucket = "COMPLETE" | "PENDING" | "MISSING";
function bucket(...flags: string[]): Bucket {
  const vals = flags.map(YesNo);
  if (vals.every((v) => v)) return "COMPLETE";
  if (vals.some((v) => v)) return "PENDING";
  return "MISSING";
}
function documents(r: Record<string, string>) {
  return {
    identity: bucket(
      g(r, "ID uploaded"),
      g(r, "Citizenship Attestation uploaded"),
      g(r, "Picture ID")
    ),
    income: bucket(g(r, "Household Income uploaded")),
    consents: bucket(
      g(r, "Release of information uploaded"),
      g(r, "Permission to work uploaded"),
      g(r, "W4 Uploaded")
    ),
  };
}

// Map CIViCORE status -> EmpowerCampus EnrollmentStatus, per season.
function statusFor(r: Record<string, string>, seasonYear: number): string {
  const cur = g(r, "Current Status");
  if (/termination/i.test(cur)) return "TERMINATED";
  const active = YesNo(g(r, "Currently Active"));
  const assignable = g(r, "Can be assigned?") === "1";
  const worksiteReady = YesNo(g(r, "Worksite Ready"));
  const hasCoach = !!g(r, "Coach");
  // Older season = archived history.
  const current = Math.max(...SEASONS.map(Number));
  if (seasonYear < current) return "ARCHIVED";
  if (active && hasCoach) return "ACTIVE";
  if (worksiteReady || assignable) return "READY_TO_ASSIGN";
  return "REGISTRATION_INCOMPLETE";
}

// Parse "Coach Partner Site" like "Empowerment Network AM 14-15" -> site+shift
function parseSite(s: string): { worksite: string | null; shift: string | null } {
  if (!s) return { worksite: null, shift: null };
  const shiftM = s.match(/\b(AM|PM)\b/);
  const shift = shiftM ? shiftM[1] : null;
  let site = s
    .replace(/\b(AM|PM)\b/g, "")
    .replace(/\b\d{2}-\d{2}\b/g, "")
    .replace(/\bAdministrative\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return { worksite: site || null, shift };
}

function idFor(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

// ---- reshape ----------------------------------------------------------------
interface FamilyRec {
  id: string;
  guardianName: string;
  phone: string;
  email: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  zip: string;
  householdSize: number;
  annualIncome: number | null;
  emergencyContacts: { name: string; relationship: string; phone: string }[];
}

const families = new Map<string, FamilyRec>();
const interns: any[] = [];
const enrollments: any[] = [];
const healthByIntern = new Map<string, any>();
const coaches = new Map<string, Set<number>>();
const worksites = new Map<string, { isVEC: boolean; seasons: Set<number> }>();

let kept = 0;
let skippedSeason = 0;
let skippedJunk = 0;

// Family key: guardian phone, then email, then address+zip.
function familyKey(r: Record<string, string>): string {
  const gp = normPhone(g(r, "Parent/Guardian Phone Number") || g(r, "Phone"));
  if (gp) return "ph_" + gp;
  const ge = (g(r, "Parent/Guardian Email Address") || g(r, "Email")).toLowerCase();
  if (ge) return "em_" + ge;
  return "ad_" + idFor(g(r, "Address 1") + g(r, "Zip Code"));
}

for (const r of records) {
  const seasons = personSeasons(r);
  if (seasons.length === 0) {
    skippedSeason++;
    continue;
  }
  if (isJunk(r)) {
    skippedJunk++;
    continue;
  }
  kept++;

  const recId = g(r, "Display Name") || g(r, "Employee ID") || g(r, "Student ID");
  const internId = `civ_${recId}`;

  // --- family (dedupe) ---
  const fkey = familyKey(r);
  const familyId = `fam_${idFor(fkey)}`;
  if (!families.has(fkey)) {
    const incomeRaw = g(r, "Family's Annual (Gross) Income").replace(/[^0-9.]/g, "");
    families.set(fkey, {
      id: familyId,
      guardianName: g(r, "Full Name of Parent/Guardian"),
      phone: g(r, "Parent/Guardian Phone Number") || g(r, "Phone"),
      email: g(r, "Parent/Guardian Email Address") || g(r, "Email"),
      address1: g(r, "Address 1"),
      address2: g(r, "Address 2"),
      city: g(r, "City"),
      state: g(r, "State"),
      zip: g(r, "Zip Code"),
      householdSize: parseInt(g(r, "Family Size")) || 0,
      annualIncome: incomeRaw ? Math.round(parseFloat(incomeRaw)) : null,
      emergencyContacts: g(r, "Emergency Contact Name")
        ? [
            {
              name: g(r, "Emergency Contact Name"),
              relationship: g(r, "Emergency Contact Relationship to You"),
              phone: g(r, "Emergency Contact Phone Number"),
            },
          ]
        : [],
    });
  }

  // --- intern (permanent identity) ---
  interns.push({
    id: internId,
    familyId,
    firstName: g(r, "First Name"),
    middleName: g(r, "Middle Name") || undefined,
    lastName: g(r, "Last Name"),
    dob: toISO(g(r, "Date of Birth")),
    gender: g(r, "Gender") || undefined,
    school: g(r, "School") || g(r, "Current School") || undefined,
    grade: g(r, "Grade") || g(r, "Calculated Grade") || undefined,
    iep: /yes/i.test(
      g(r, "Do you have an Individual Education Plan (IEP) for physical, learning or emotional disability?")
    ),
    interests: interests(r),
  });

  // --- health partition (allergies not in this export; carry disability) ---
  const disability = g(r, "Disability Type");
  healthByIntern.set(internId, {
    allergies: [],
    medicalConditions: disability ? [disability] : [],
  });

  // --- enrollment (one per matched season) ---
  const coachName = g(r, "Coach");
  const coachId = coachName ? `coach_${idFor(coachName)}` : null;
  const { worksite, shift } = parseSite(g(r, "Coach Partner Site"));
  const worksiteId = worksite ? `site_${idFor(worksite)}` : null;

  for (const s of seasons) {
    const yr = Number(s);
    enrollments.push({
      id: `enr_${recId}_${yr}`,
      internId,
      seasonYear: yr,
      status: statusFor(r, yr),
      coachId,
      worksiteId,
      shift,
      fundingType: "UNFUNDED",
      incomeStatus: "NO_INCOME",
      absenceCount: 0,
      documents: documents(r),
      temporaryClearance: false,
    });
    if (coachName) {
      if (!coaches.has(coachName)) coaches.set(coachName, new Set());
      coaches.get(coachName)!.add(yr);
    }
    if (worksite) {
      if (!worksites.has(worksite))
        worksites.set(worksite, { isVEC: /empowerment|VEC/i.test(worksite), seasons: new Set() });
      worksites.get(worksite)!.seasons.add(yr);
    }
  }
}

// ---- summary ----------------------------------------------------------------
console.log("\n===== RESHAPE SUMMARY =====");
console.log(`Kept (2025/2026, real people): ${kept}`);
console.log(`  skipped — other seasons:     ${skippedSeason}`);
console.log(`  skipped — junk/test/staff:   ${skippedJunk}`);
console.log(`\nWould write to EmpowerCampus:`);
console.log(`  families:    ${families.size}`);
console.log(`  interns:     ${interns.length}`);
console.log(`  enrollments: ${enrollments.length}`);
const bySeason: Record<number, number> = {};
enrollments.forEach((e) => (bySeason[e.seasonYear] = (bySeason[e.seasonYear] || 0) + 1));
console.log(`    by season: ${JSON.stringify(bySeason)}`);
console.log(`  coaches:     ${coaches.size}`);
console.log(`  worksites:   ${worksites.size}`);

// siblings detected = families with >1 intern
const internsPerFamily: Record<string, number> = {};
interns.forEach((i) => (internsPerFamily[i.familyId] = (internsPerFamily[i.familyId] || 0) + 1));
const sibFamilies = Object.values(internsPerFamily).filter((n) => n > 1).length;
console.log(`  families with siblings linked: ${sibFamilies}`);

console.log("\n--- sample interns ---");
interns.slice(0, 4).forEach((i) => {
  const fam = [...families.values()].find((f) => f.id === i.familyId);
  console.log(
    `  ${i.firstName} ${i.lastName} | DOB ${i.dob} | grade ${i.grade} | guardian ${fam?.guardianName || "—"} | interests ${i.interests.slice(0, 2).join(", ")}`
  );
});
console.log("\n--- sample coaches ---", [...coaches.keys()].slice(0, 8));
console.log("--- sample worksites ---", [...worksites.keys()].slice(0, 8));

// Data-quality flags worth surfacing
const noDob = interns.filter((i) => !i.dob).length;
console.log(`\nData-quality notes: ${noDob} interns with unparseable DOB.`);

if (!WRITE) {
  console.log("\nDRY RUN — nothing written. Re-run with --write to import for real.");
  process.exit(0);
}

// ---- write to Firestore -----------------------------------------------------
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

  // Firestore batches cap at 500 ops; build a flat op list, then chunk.
  type Op = { path: string[]; data: any };
  const ops: Op[] = [];
  for (const f of families.values())
    ops.push({ path: ["families", f.id], data: strip(f) });
  for (const i of interns) {
    ops.push({ path: ["interns", i.id], data: strip(i) });
    ops.push({ path: ["interns", i.id, "sensitive", "health"], data: healthByIntern.get(i.id) });
  }
  for (const e of enrollments) ops.push({ path: ["enrollments", e.id], data: strip(e) });
  for (const [name, yrs] of coaches)
    ops.push({
      path: ["coaches", `coach_${idFor(name)}`],
      data: { name, status: "ACTIVE", seasonYears: [...yrs] },
    });
  for (const [name, info] of worksites)
    ops.push({
      path: ["worksites", `site_${idFor(name)}`],
      data: {
        name,
        contactName: "",
        contactPhone: "",
        isVEC: info.isVEC,
        totalPositions: 50,
        filledPositions: 0,
        activeSeasons: [...info.seasons],
      },
    });

  console.log(`\nWriting ${ops.length} documents to Firestore...`);
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    for (const op of ops.slice(i, i + 400)) {
      let ref: any = db.collection(op.path[0]).doc(op.path[1]);
      if (op.path.length === 4) ref = ref.collection(op.path[2]).doc(op.path[3]);
      batch.set(ref, op.data, { merge: true });
    }
    await batch.commit();
    console.log(`  committed ${Math.min(i + 400, ops.length)}/${ops.length}`);
  }
  console.log("\n✅ Import complete.");
  process.exit(0);
})();

function strip<T extends { id?: string }>(o: T): Omit<T, "id"> {
  const { id, ...rest } = o as any;
  // drop undefined (Firestore rejects it)
  Object.keys(rest).forEach((k) => rest[k] === undefined && delete rest[k]);
  return rest;
}
