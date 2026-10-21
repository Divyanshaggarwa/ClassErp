# Deployment and Distribution

## 1. Supabase (production)
1. Create a **separate production project** (do not reuse the dev one).
2. `npx supabase link --project-ref <prod-ref> && npx supabase db push`.
3. Auth settings: disable email confirmation; set Site URL and redirect URLs to the Vercel domain; enable login rate limits.
4. Enable `pg_cron` and confirm the `expire-sessions` job exists.
5. Run `npm run seed` against production **once**, with the real `students.csv`, then delete the local CSV.
6. Enable daily backups (or export before each semester).

## 2. Web (Vercel)
1. Push to GitHub, import the repo in Vercel.
2. **Root Directory:** `apps/web`. Enable "Include source files outside of the Root Directory" so `packages/*` build.
3. Environment variables (Production + Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_ERP_EMAIL_DOMAIN`.
4. Deploy; verify login, marking and PDF export on the live URL.
5. Optional: custom domain, Vercel Analytics.

### iOS via PWA
`apps/web/public/manifest.webmanifest` with `display: standalone`, theme colour matching `bg`, 192/512 icons and an Apple touch icon. Share steps with iOS students: **Safari → Share → Add to Home Screen**.

## 3. Android APK (EAS)
```bash
npm i -g eas-cli
eas login
cd apps/mobile
eas build:configure
```
`apps/mobile/eas.json`
```json
{
  "build": {
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" },
      "env": { "EXPO_PUBLIC_API_BASE_URL": "https://<your-app>.vercel.app" }
    },
    "production": { "autoIncrement": true }
  }
}
```
```bash
eas build -p android --profile preview
```
Share the build link/QR in the class WhatsApp group. Tell students to allow "install unknown apps" for their browser. Bump `version` and `android.versionCode` for each release; for faster fixes use EAS Update for JS-only changes.

## 4. Release process
1. Update `CHANGELOG.md`, bump versions.
2. Merge to `main` → Vercel deploys web.
3. Build APK, install on a test phone, run the pre-release checklist in `TESTING.md`.
4. Announce to class with: web link, APK link, iOS PWA steps, and a 60-second how-to.

## 5. Rollback
- Web: Vercel → Deployments → Promote previous.
- Database: forward-only migrations; write a corrective migration. Keep a pre-release backup.
- Mobile: re-share the previous APK.

## 6. Day-of-use runbook (CR)
Open the app 5 minutes early → Start session → show passkey on projector → watch Live Board → at expiry, check absentees, fix exceptions → Export PDF → hand to faculty.
