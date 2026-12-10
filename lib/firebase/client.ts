import { getApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth } from "firebase/auth";

// ============================================================================
// Client SDK — browser only, lazily initialized. Init is deferred to the first
// getClientAuth() call (which only fires on user interaction), so it never runs
// during SSR/prerender where the public config may be absent.
// These NEXT_PUBLIC_ values are safe to expose; they're not secrets.
// ============================================================================

let cached: Auth | null = null;

export function getClientAuth(): Auth {
  if (cached) return cached;
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
  const app = getApps().length ? getApp() : initializeApp(config);
  cached = getAuth(app);
  return cached;
}
