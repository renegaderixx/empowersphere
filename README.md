# EmpowerCampus

Youth workforce operations platform for **Step-Up Omaha**. Next.js (App Router) + TypeScript, built to deploy on Vercel.

**Phases 1–2 are in this repo.** It runs two ways with no code change:

- **No env vars** → in-memory mock data, no auth. Local dev, boots instantly.
- **Firebase env vars present** → live Firestore, session-cookie auth, custom-claim roles, viewer-scoped queries. See **[SETUP-FIREBASE.md](./SETUP-FIREBASE.md)**.

The switch is automatic (`lib/data-layer.ts` → `resolveDataSource()`).

## What's in this build

| Screen | Route | What it proves |
|---|---|---|
| Operations dashboard | `/` | Season-filtered triage rail, safety dots, compliance bars, multi-select + bulk assign, full worksites drop out of the dropdown |
| Intern profile | `/interns/[id]` | Medical safety banner with acknowledge-logging, 3-bucket compliance tracker, sibling links, 3-absence review state |
| Application intake | `/apply` | Document hard-stop — submit stays locked until required docs are attached; required income docs change with declared status |

The rule engine (`lib/rules.ts`), RBAC matrix (`lib/rbac.ts`), and data model (`lib/types.ts`) encode the spec directly, not just the UI.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
```

## Deploy to Vercel

```bash
npm i -g vercel
vercel             # first run links the project
vercel --prod      # ships it
```

Or push to GitHub and "Import Project" in the Vercel dashboard. `vercel.json` is already configured (framework auto-detected, region `cle1` — closest edge to Omaha).

## The one seam that matters

Every screen reads through `lib/data-layer.ts`. Today it returns mock data. To go live you write **one** new file implementing the `DataSource` interface against Firebase or Supabase, then change the last line:

```ts
export const db: DataSource = new FirebaseDataSource();  // was: new MockDataSource()
```

No page or component changes.

## Build roadmap (honest version)

**Phase 1 — this repo. Done.** Screens, rules, model, deployable shell.

**Phase 2 — real backend. Done (Firebase).** Firestore `DataSource`, session-cookie auth, custom-claim roles, viewer-scoped reads, security rules mirroring the RBAC matrix, medical-data partition. Setup in SETUP-FIREBASE.md.

**Phase 3 — document storage + hard-stop enforcement.** Storage bucket per compliance category; the server re-checks `evaluateHardStop()` before writing `status = APPLIED` (the client block is UX, the server block is the real gate).

**Phase 4 — automation.** Email (Resend/SendGrid) for submission + missing-doc + termination alerts; SMS (Twilio) for the 48-hour nudges.

**Phase 5 — the finicky ones.** Income-date validation (recommend attested pay-date + evidence upload over unreliable OCR), optional digital-notary integration, audit-log surface for leadership overrides.

## Not solved by code alone

FERPA/HIPAA-alignment is configuration + operational policy + provider agreements (BAAs), not a library. Both Firebase and Supabase can be run compliantly, but that's a setup track, not a `npm install`.
