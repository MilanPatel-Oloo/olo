# Releasing Oloo+ on Google Play

Supabase is already hosted (https://hpszhakpmmezedwnnkqg.supabase.co), so only the app is built and uploaded.
Run commands from `D:\Oloo-main\frontend` unless noted.

## 1. Supabase (once)

1. SQL Editor → run `supabase/delete-account.sql`.
2. Edge Functions → deploy `delete-account` (paste `supabase/functions/delete-account/index.ts`), then turn
   **Verify JWT OFF** in its settings. The function checks the JWT itself.

## 2. EAS account and keys (once)

```powershell
npm install -g eas-cli
eas login
```

`.env` is not uploaded to EAS, so the build needs the keys as EAS environment variables.
On expo.dev → your project → **Environment variables** → add both, ticking **Preview** and **Production**:

| Name | Value |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | same as in `.env` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | same as in `.env` (`sb_publishable_…`) |

A release build without them stops at startup with "release build has no Supabase keys" (see `src/lib/env.ts`).

## Push notifications (once)

Expo Go can't receive push on Android, so test with a build from section 4.

1. Firebase: `frontend/google-services.json` comes from the Oloo-Plus project. Generate a service account key
   (**Project settings → Service accounts**) and keep it outside this repo.
2. Upload the key: `eas credentials` → Android → production → Google Service Account → FCM V1.
3. iPhone only: join the Apple Developer Program, then run `eas credentials -p ios` and create a push key.
4. SQL Editor → run `supabase/push-notifications.sql`, `supabase/new-listing-notifications.sql` and
   `supabase/chat-notifications.sql`.
5. Edge Functions → deploy `send-push` (paste `supabase/functions/send-push/index.ts`), then turn
   **Verify JWT OFF** in its settings.
6. Edge Functions → Secrets → add `PUSH_WEBHOOK_SECRET` with a long random value.
7. Integrations → Database Webhooks → create one on table `notifications`, event **Insert**, type **Supabase Edge Function**,
   function `send-push`, with an HTTP header `x-webhook-secret` set to the same value.

## 3. Privacy Policy and account-deletion pages (once, and after edits)

1. In `public/privacy.html` and `public/delete-account.html`, replace every `{{CONTACT_EMAIL}}` and
   `{{OPERATOR_NAME}}` with your support email and business or owner name.
2. Publish them with EAS Hosting:

   ```powershell
   npx expo export --platform web
   eas deploy --prod
   ```

   On the first deploy, choose the subdomain `oloo-plus`. The pages are then at
   `https://oloo-plus.expo.app/privacy.html` and `https://oloo-plus.expo.app/delete-account.html`.
   If you pick another name, update `SITE_URL` in `src/lib/constants.ts` **before** building the app.
   (This also publishes the web version of the app at that address; it still requires login.)

## 4. Build

```powershell
eas build -p android --profile preview      # APK: install on your phone and test first
eas build -p android --profile production   # .aab for Google Play
```

Test on the preview APK: sign up, log in, post an ad, chat, change language, open
Settings → Privacy Policy, and delete a test account.

## 5. Google Play Console

1. Create a developer account ($25, one-time) and a new app named **Oloo+**.
2. **App content**:
   - Privacy policy: `https://sites.google.com/view/oloo-plus/home`
   - Account deletion URL: `https://sites.google.com/view/oloo-plus-delete/home`
   - Target audience: 18+. Ads: the app contains no ads.
   - Content rating questionnaire.
   - Data safety: see below.
3. Upload the `.aab` to **Testing → Closed testing**. New personal developer accounts need
   **12 testers opted in for 14 days** before Production access is granted.
4. After that, promote the release to **Production**.

### Data safety answers

- Data is **encrypted in transit**: Yes. Users can **request deletion**: Yes (in-app + URL above).
- No data is sold or used for ads. No data is shared with third parties for their own use
  (Supabase, MyMemory, Expo, Google and Apple act as service providers).
- Collected, required, for **App functionality** and **Account management**:
  - Location: Approximate location (the area the user picks for their profile and ads)
  - Personal info: Name, Email address, User IDs, Phone number
  - Photos: profile photo, ad photos, ID and selfie for optional verification
  - Messages: in-app chats
  - Other user-generated content: ads, reviews, reports
  - App activity: App interactions (which ads you viewed, used only for view counts)
  - Device or other IDs: push token for notifications
- Not collected: precise location (the GPS is never read), financial info
  (Boost is off in release builds, so there are no purchases), contacts, audio, files, health.

## Releasing updates

Bump `version` in `app.json` (e.g. 1.0.1), then build production again. The build number (versionCode)
increases automatically.
