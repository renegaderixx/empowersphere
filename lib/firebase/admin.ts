import {
  App,
  cert,
  getApps,
  initializeApp,
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

// ============================================================================
// Admin SDK — server only. Lazily initialized so it never runs at import time
// (which would crash `next build` when env vars aren't present). Credentials
// come from Vercel env vars, never committed.
// ============================================================================

export function firebaseConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

let cached: App | null = null;

function getApp(): App {
  if (cached) return cached;
  const existing = getApps();
  if (existing.length) {
    cached = existing[0];
    return cached;
  }
  cached = initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      // Vercel stores the key with literal \n; restore real newlines.
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
  return cached;
}

export function adminAuth() {
  return getAuth(getApp());
}

let firestoreConfigured = false;
export function adminDb() {
  const fs = getFirestore(getApp());
  if (!firestoreConfigured) {
    try {
      fs.settings({ ignoreUndefinedProperties: true });
    } catch {
      // settings can only be applied once; ignore on hot-reload re-entry
    }
    firestoreConfigured = true;
  }
  return fs;
}
