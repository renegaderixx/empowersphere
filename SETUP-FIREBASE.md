# Going live on Firebase

This takes EmpowerCampus off mock data and onto your own Firestore, with real
sign-in and role enforcement. ~20 minutes. Its own project — nothing shared.

## 1. Create the Firebase project

1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project**. Name it (e.g. `empowercampus`).
2. **Build → Firestore Database → Create database** → production mode → region `nam5` (US).
3. **Build → Authentication → Get started → Email/Password → Enable.**

## 2. Get your two sets of credentials

**Client config** (Project settings → General → Your apps → Web app `</>`):
copy `apiKey`, `authDomain`, `projectId`, `appId`.

**Service account** (Project settings → Service accounts → **Generate new private key**):
downloads a JSON file with `project_id`, `client_email`, `private_key`.

## 3. Fill in env vars

```bash
cp .env.local.example .env.local
```

Map the JSON into the server vars and the web config into the `NEXT_PUBLIC_` vars.
For `FIREBASE_PRIVATE_KEY`, paste the whole key in double quotes with the `\n`
sequences intact — one line.

## 4. Push rules, indexes, and seed data

```bash
npm i -g firebase-tools
firebase login
firebase use --add            # pick your project, alias it "default"
firebase deploy --only firestore:rules,firestore:indexes
```

Create your own login in **Authentication → Users → Add user** (email + password),
then seed and grant yourself admin:

```bash
npm install
npm run seed -- --admin-email you@example.com
```

Sign out / back in so the new admin claim lands in your token.

## 5. Run it

```bash
npm run dev        # now hits Firestore, redirects to /login
```

Sign in with the user you just made admin. You'll land on the operations
dashboard reading live data.

## 6. Deploy to Vercel

Add every var from `.env.local` into **Vercel → Project → Settings → Environment
Variables** (same names). Then:

```bash
vercel --prod
```

## How roles work

A user's access is a **custom claim** on their Firebase Auth account, not a field
they can edit. `role` is one of `PARENT` / `PARTNER` / `COACH` / `LEADERSHIP` /
`ADMIN`, plus a scope claim where it applies:

| Role | Extra claim | Sees |
|---|---|---|
| COACH | `coachId` | only their assigned roster |
| PARTNER | `worksiteId` | only interns at their site — **no medical data** |
| PARENT | `familyId` | only their own children |
| LEADERSHIP / ADMIN | — | everything, incl. legal/medical |

The seed script sets the first ADMIN. Assigning other roles is a Phase-3 admin
screen; until then you set claims the same way the seed does
(`auth.setCustomUserClaims`).

## Where enforcement actually lives

Two walls, on purpose:

1. **Server (`lib/firebase/data-source.ts`)** — the app reads via the Admin SDK
   and scopes every query to the viewer. This is the real gate on the read path.
2. **Security rules (`firestore.rules`)** — the backstop for any direct client
   access. Medical data lives in `interns/{id}/sensitive/health`, a partition
   partners are locked out of, because Firestore rules gate whole documents, not
   single fields. That partition is the spec's "need to know" policy made real.
