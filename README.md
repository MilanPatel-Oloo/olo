# Olo

Olo is an Android/iOS marketplace app for the textile and machinery trade in India, built first for Surat and Gujarat. Users can:

- post ads for embroidery, hot fix and stitching machines, property, operators and services
- chat with buyers and sellers
- rate traders
- report companies by GST number

The app is available in English, Hindi and Gujarati.

- **App:** Expo / React Native, in [`frontend/`](frontend/)
- **Backend:** Supabase (hosted). It holds the database, login, file storage and four edge functions. There is no separate server in this repo.
- **Play Store package:** `com.olo.marketplace`. The older ids `oloo-plus` and `olooplus` are kept on purpose; see [Gotchas](#gotchas).

---

## 1. Get it running

You need Node 20 or later, npm, and the **Expo Go** app on your phone. Expo Go must support **SDK 58**, because the project uses Expo SDK 58 with React Native 0.88 and React 19.3.

```bash
git clone https://github.com/MilanPatel-Oloo/olo.git
cd olo/frontend
npm install                 # .npmrc already sets legacy-peer-deps=true; keep it
```

Create `frontend/.env`. It is gitignored, so ask the project owner for the values:

```env
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
```

Then start the dev server:

```bash
npx expo start --lan --port 8081            # phone on the same Wi-Fi
npx expo start --tunnel ngrok --port 8081   # phone on another network
```

Scan the QR code with Expo Go. Without the two keys the app stops at startup on purpose ([`src/lib/env.ts`](frontend/src/lib/env.ts)). There is no offline or mock-data mode: the app always talks to the real Supabase project.

Some things don't work in Expo Go:

- **Push notifications.** Expo Go can't receive push on Android. Test them on an EAS build.
- **Boost (paid promotion)** and the **Admin sign-in link** on the login screen. They only show in development builds ([`src/lib/features.ts`](frontend/src/lib/features.ts)). Admins can still open `/admin/login` directly.

---

## 2. Repository layout

```
frontend/                  Expo app (the only thing that gets built)
  app/                     Screens, file-based routing (expo-router)
    (tabs)/                Home, Categories, Chats, Profile
    admin/                 Admin panel: dashboard, listings, users, categories,
                           banners, reports, verifications
    auth/                  Login and signup (email/mobile + password)
    listing/ post/ chat/ seller/ rate/ trader-reports.tsx ...
  src/
    lib/liveApi.ts         ALL Supabase calls (tables, RPCs, storage, functions)
    lib/api.ts             What screens import; re-exports liveApi
    lib/supabase.ts        Supabase client; a 401 sends the user back to login
    lib/authContext.tsx    Session and current profile
    lib/localize.ts        Picks en/hi/gu text for data from the DB
    lib/i18n.ts + locales/ UI strings (en.json, hi.json, gu.json)
    lib/push.ts            Push token registration
    lib/features.ts        Features that are on only in dev builds
    lib/constants.ts       Policy and terms URLs and other constants
    components/            Shared UI (AuthGate, ListingCard, PromoCarousel, ...)
  public/                  privacy.html, terms.html, delete-account.html
  app.json / app.config.js Expo config (package, EAS project id, plugins)
  eas.json                 Build profiles: preview (APK) and production (AAB)
  google-services.json     Firebase Android config, needed for push
  DEPLOY.md                Step-by-step release checklist (read before building)

supabase/
  functions/               Edge functions (Deno), see section 4
  *.sql                    Small, standalone DB change scripts, see section 5
  live-schema.csv          Export of the live DB schema (reference only)
  config.toml              Turns JWT verification off per function

store-assets/              Play Store icon, feature graphic, screenshots, listing text
```

---

## 3. Third-party services

Every outside service the project depends on:

| Service | What it does for Olo | Where in the code | Account / config |
|---|---|---|---|
| **Supabase** | Postgres database, auth (email/mobile + password), file storage, edge functions, row-level security | [`src/lib/supabase.ts`](frontend/src/lib/supabase.ts), [`src/lib/liveApi.ts`](frontend/src/lib/liveApi.ts), [`supabase/`](supabase/) | Hosted project. URL and publishable key go in `.env` and EAS env vars. Function secrets are set in the Supabase dashboard |
| **Expo / EAS** | Builds (`eas build`), over-the-air updates (`expo-updates`), env vars for builds, push delivery service | [`app.json`](frontend/app.json), [`eas.json`](frontend/eas.json) | Expo account `milanpatel1212`, project `oloo-plus` (id `b6cb179d-…`). Signing keystore and FCM key are stored in EAS credentials |
| **Expo Push service** (`exp.host`) | Delivers phone notifications (forwards to FCM/APNs) | [`supabase/functions/send-push`](supabase/functions/send-push/index.ts), [`src/lib/push.ts`](frontend/src/lib/push.ts) | No key. Called from the `send-push` edge function |
| **Firebase Cloud Messaging** | Android push transport | [`frontend/google-services.json`](frontend/google-services.json) | Firebase project `oloo-plus`. The service-account key is uploaded to EAS and never committed |
| **MyMemory** (`api.mymemory.translated.net`) | Free machine translation of ad title and description into en/hi/gu | [`supabase/functions/translate-listing`](supabase/functions/translate-listing/index.ts) | No key. Limit is about 5k chars/day, or about 50k with the optional `MYMEMORY_EMAIL` function secret |
| **OpenStreetMap + Leaflet** (via `unpkg.com`) | Map screen: tiles and map library, loaded inside a WebView | [`app/map.tsx`](frontend/app/map.tsx) | No key. Follow the OSM tile usage policy |
| **jsDelivr** | Icon fonts for the **web** build only (phones use embedded fonts) | [`src/hooks/use-icon-fonts.ts`](frontend/src/hooks/use-icon-fonts.ts) | No key |
| **esm.sh** | Loads `supabase-js` inside the edge functions | `supabase/functions/*/index.ts` | No key |
| **Google Sites** | Hosts the Privacy Policy and Account-deletion pages that Google Play links to | [`src/lib/constants.ts`](frontend/src/lib/constants.ts) | Owner's Google account |
| **Google Play Console** | Store listing and releases | [`DEPLOY.md`](frontend/DEPLOY.md), [`store-assets/`](store-assets/) | Package `com.olo.marketplace` |
| **Pexels** | Stock photos used for sample banners and dev-only "sample photo" buttons | [`supabase/home-banners.sql`](supabase/home-banners.sql), `app/post/new.tsx`, `app/profile/verify.tsx` | No key. Replace the sample banners before launch |

Phone location is never read. Users pick their city or area from built-in lists ([`indianCities.ts`](frontend/src/lib/indianCities.ts), [`suratAreas.ts`](frontend/src/lib/suratAreas.ts)), so no geocoding service is used.

### Where keys and secrets live

Nothing secret is in this repo. Ask the project owner for access to each of these:

| Value | Where it is set |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | `frontend/.env` (local), and EAS → Environment variables (preview + production) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Provided to edge functions automatically by Supabase |
| `PUSH_WEBHOOK_SECRET` | Supabase → Edge Functions → Secrets, and the same value as header `x-webhook-secret` on the Database Webhook |
| `MYMEMORY_EMAIL` (optional) | Supabase → Edge Functions → Secrets |
| Android keystore, FCM V1 service-account key | EAS credentials (`eas credentials`) |

---

## 4. Supabase edge functions

All four have **Verify JWT turned off** ([`supabase/config.toml`](supabase/config.toml)). They check the caller themselves, so keep it off when you redeploy.

| Function | Called by | What it does |
|---|---|---|
| `create-account` | Signup screen (no session yet) | Creates the auth user, profile and avatar together, and rolls back if a step fails |
| `delete-account` | Settings → Delete account | Deletes the user's rows (`delete_user_data`), photos and login. Required by Google Play |
| `translate-listing` | The app right after an ad is posted, and Admin → Listings → "Translate old" | Translates title and description with MyMemory and saves them in `listings.translations` |
| `send-push` | A Database Webhook on `notifications` INSERT | Sends the phone notification through Expo Push |

Deploy with the Supabase CLI (`supabase functions deploy <name> --no-verify-jwt`) or paste the file into the dashboard editor.

---

## 5. Database: read this before changing it

- **There is no full schema file, and you should not create one.** The live database is the source of truth. [`supabase/live-schema.csv`](supabase/live-schema.csv) is an export of it for reference (exported 2026-10-21, so newer changes are missing).
- Each DB change is a **small, standalone, re-runnable `.sql` file** in `supabase/`. You run it by hand in Supabase → SQL Editor. Don't run a script against live unless you know it has not been run yet and it fits the live schema.
- Security is **row-level security plus a logged-in user**. `require-login.sql` revokes all anonymous access. The app also sends users with an expired or missing session back to login ([`AuthGate.tsx`](frontend/src/components/AuthGate.tsx)).
- Main tables: `profiles`, `profile_private` (phone and email, owner-only), `listings`, `categories`, `chats`, `messages`, `notifications`, `reviews`, `reports`, `trader_reports` (read through the `trader_reports_feed` view, which hides the reporter), `saved_listings`, `blocked_users`, `boosts`, `banners`, `verifications`, `admins`.
- Storage buckets: `avatars`, `listing-photos`, `verification-docs`, `banners`.

The SQL files and what each one does:

| File | Purpose |
|---|---|
| `password-auth.sql`, `require-login.sql` | Password login, and blocking all anonymous access (run in this order) |
| `translations.sql` | `name_i18n`, `title_i18n` and `listings.translations` columns for en/hi/gu |
| `oct24-updates.sql` | hi/gu category names, `listing_views` (one view per user), new-listing notification trigger |
| `push-notifications.sql`, `new-listing-notifications.sql`, `chat-notifications.sql` | Push tokens and notification triggers |
| `chat-notification-grouping.sql` | One notification per chat (sender name, photo, message count, last 5 messages) |
| `delete-account.sql` | `delete_user_data` used by the `delete-account` function |
| `seller-phone.sql` | `get_listing_phone` RPC for the Call button |
| `trader-reports.sql` | Trader reports table and feed view |
| `home-banners.sql` | Banner storage policies and sample banners |
| `avatars-storage.sql` | Lets users upload their own profile photo |
| `admin-listing-restore-delete.sql` | Admin Restore and Delete listing RPCs |
| `ban-enforcement.sql` | Ban and suspend: blocks login and writes |
| `services-subcategories.sql`, `restore-categories-services-subs.sql` | Category setup (Services and its six subcategories) |
| `prelaunch-cleanup.sql` | Removes sample ads and demo trader reports before launch |

Not every file is confirmed to have been run on live. Check with the project owner before you rely on one.

---

## 6. How the app is put together

- **Routing:** `expo-router`, so each file in `frontend/app/` is a screen. `_layout.tsx` loads fonts, i18n, the auth session and the push setup.
- **Data access:** every screen goes through `api` ([`src/lib/api.ts`](frontend/src/lib/api.ts)) → [`liveApi.ts`](frontend/src/lib/liveApi.ts). Add new queries there, not inside screens.
- **Auth:** email or mobile plus password. Signup goes through the `create-account` function. Banned users are sent to `/banned`.
- **Admin:** the screens under `app/admin/` are shown only if the user's id is in the `admins` table. The server enforces this too, through RLS and `is_admin()` RPCs.
- **Languages:**
  - UI text comes from `src/locales/{en,hi,gu}.json` through `t()`.
  - Admin-entered content (categories, fields, banners) has Hindi and Gujarati that the admin types in.
  - Ad title and description are machine-translated by `translate-listing`.
  - Screens show DB text through `useLocalize()`, which falls back to the original text.
- **Notifications:** a row in `notifications` triggers the Database Webhook, which calls `send-push`, which goes to Expo Push and then FCM/APNs. The same rows show in the in-app Notifications screen. Chat messages are merged into one notification per chat, and `send-push` gives them an Android `tag` so the phone replaces the earlier one.
- **Per-category rules in code:** [`categoryFields.ts`](frontend/src/lib/categoryFields.ts) `applyCategoryRules` adjusts categories as they load (Embroidery type fields, Property cleanup, Labour fields and salary, Services subcategories, which categories have no photos or no condition). Each Services subcategory's own fields are in [`serviceFields.ts`](frontend/src/lib/serviceFields.ts). Change these files, not the database, for those categories.

---

## 7. Building and releasing

The full checklist (EAS env vars, push setup, Play Console, data-safety answers) is in [`frontend/DEPLOY.md`](frontend/DEPLOY.md).

```bash
cd frontend
eas build -p android --profile preview      # APK to test on a phone
eas build -p android --profile production   # AAB for Google Play
```

Built files go to `builds/`, which is gitignored. To release an update, raise `version` in `app.json`; the build number goes up on its own.

---

## Gotchas

- **Package vs. old ids:** the Play package is `com.olo.marketplace`. The Expo slug `oloo-plus`, URL scheme `olooplus`, `oloo.` storage keys and Google Sites URLs keep the old spelling on purpose. Don't "fix" them: changing them breaks logins, links and EAS.
- **`google-services.json`** must contain an Android app for `com.olo.marketplace`, or the Android build fails at the google-services step.
- **`npm install` peer-dependency errors:** keep `legacy-peer-deps=true` in `frontend/.npmrc` (an optional peer of expo-router 58 conflicts).
- **Port 8081 already in use:** another copy of the project may be running a dev server. Stop that one first.
- **Translations missing on new ads:** check that `translations.sql` has been run and look at the `translate-listing` logs in Supabase. MyMemory's free daily limit may be used up.
- **Push paused:** if notifications stop, the `send_push` trigger on `notifications` may be disabled, or the webhook secret may not match `PUSH_WEBHOOK_SECRET`.

## Known gaps

- There is no forgot-password flow. Editing phone or email in the profile updates `profile_private` only, not the login.
- Boost has no real payment yet, so it is hidden in release builds.
- New-listing notifications create one row per user. That needs a redesign before about 1–2k users.
- Chats, user names and trader reports are not translated. Notification text is English only.
