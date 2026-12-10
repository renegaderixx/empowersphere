/**
 * Seed Firestore with starter data and (optionally) bootstrap an admin.
 *
 *   npm run seed                              # data only
 *   npm run seed -- --admin-email you@x.com   # data + grant ADMIN to that user
 *
 * Requires FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY
 * in .env.local (the npm script loads it via --env-file). The admin user must
 * already exist in Firebase Auth (create them in the console first).
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import {
  coaches,
  enrollments,
  families,
  interns,
  worksites,
} from "../lib/mock-data";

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
const auth = getAuth();

async function seed() {
  const batch = db.batch();

  for (const f of families) {
    batch.set(db.collection("families").doc(f.id), stripId(f));
  }

  for (const i of interns) {
    const { health, ...identity } = i;
    batch.set(db.collection("interns").doc(i.id), stripId(identity));
    // Medical data goes into the protected partition, never the parent doc.
    batch.set(
      db.collection("interns").doc(i.id).collection("sensitive").doc("health"),
      health
    );
  }

  for (const e of enrollments) {
    batch.set(db.collection("enrollments").doc(e.id), stripId(e));
  }
  for (const c of coaches) {
    batch.set(db.collection("coaches").doc(c.id), stripId(c));
  }
  for (const w of worksites) {
    batch.set(db.collection("worksites").doc(w.id), stripId(w));
  }

  await batch.commit();
  console.log(
    `Seeded: ${families.length} families, ${interns.length} interns, ${enrollments.length} enrollments, ${coaches.length} coaches, ${worksites.length} worksites.`
  );
}

async function grantAdmin(email: string) {
  const user = await auth.getUserByEmail(email).catch(() => null);
  if (!user) {
    console.error(
      `No Firebase Auth user for ${email}. Create them in the console, then re-run.`
    );
    return;
  }
  await auth.setCustomUserClaims(user.uid, { role: "ADMIN" });
  await db.collection("users").doc(user.uid).set(
    { email, role: "ADMIN" },
    { merge: true }
  );
  console.log(`Granted ADMIN to ${email} (${user.uid}). They must sign in again.`);
}

function stripId<T extends { id: string }>(o: T): Omit<T, "id"> {
  const { id, ...rest } = o;
  return rest;
}

async function main() {
  const emailFlag = process.argv.find((a) => a.startsWith("--admin-email="));
  const emailArgIdx = process.argv.indexOf("--admin-email");
  const email = emailFlag
    ? emailFlag.split("=")[1]
    : emailArgIdx >= 0
    ? process.argv[emailArgIdx + 1]
    : null;

  await seed();
  if (email) await grantAdmin(email);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
