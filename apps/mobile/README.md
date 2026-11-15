# ClassERP mobile app

The Expo app uses the same Supabase project as the website, but does not call the website or its Next.js API. Session data, attendance, forms, vault items, and reports are read from or written to Supabase using the signed-in user's access token and database RLS policies. PDFs are generated and shared on the device.

## Setup

1. Copy `.env.example` to `.env` and set the Supabase URL and anon key for the project used by the website.
2. Configure an EAS project ID for push-token registration. Run `eas init` from this directory and keep the generated project ID in the Expo app config; do not put credentials in the app.
3. Apply the CR RLS helper migration and deploy the mobile-only Supabase Edge Functions once. From the repository root, log in to the Supabase CLI, link it to the same project, then run:

   ```sh
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   supabase secrets set ERP_EMAIL_DOMAIN=classerp.local
   supabase secrets set MASTER_DATABASE_PASSWORD='<choose-a-strong-password>'
   supabase secrets set ANNOUNCEMENT_WEBHOOK_SECRET='<choose-a-different-strong-secret>'
   supabase functions deploy mobile-admin
   supabase functions deploy announcement-push
   ```

   If you are applying the database setup in the Supabase Dashboard instead, paste the complete [`sql-editor-mobile-setup.sql`](../../supabase/sql-editor-mobile-setup.sql) file into the SQL Editor and run it once.

   Set `ERP_EMAIL_DOMAIN` to the same value as `EXPO_PUBLIC_ERP_EMAIL_DOMAIN`. Set `MASTER_DATABASE_PASSWORD` to a strong private password for the Master Database screen; it is checked by the Edge Function and is never bundled with the app. If you want it to match the website's existing unlock password, set the server secret to that same value; consider rotating the website's client-side password as well. The function uses Supabase's server-side `SUPABASE_SERVICE_ROLE_KEY` to create/reset auth accounts and perform CR student record changes. Never put that key or the Master Database password in the mobile `.env`.
   In the Supabase Dashboard, create a Database Webhook for `public.announcements` INSERT events that calls `https://<project-ref>.supabase.co/functions/v1/announcement-push` with `Authorization: Bearer <ANNOUNCEMENT_WEBHOOK_SECRET>`. The function sends announcement and emergency alerts to registered Expo tokens; it does not send session-start notifications.
4. Start Expo from this directory with `npm start`. The Next.js website does not need to be running.

CR session actions and student attendance use the Supabase client directly and are restricted by RLS. Student attendance uses a device-bound RPC; session secrets are no longer readable from the general sessions query. `supabase db push` also applies the mobile forms/vault and attendance/announcements migrations, including the announcement feed and push-token table. The public `vault` storage bucket is used by the app's public file URLs. Only authenticated CRs can upload, update, or remove vault objects.

The mobile navigation follows each website role. CRs can manage live sessions, history and PDF reports, the student directory, vault, data-collection forms, exports, and the master database. Students can mark attendance, read announcements, browse the vault, view attendance analytics, and submit active forms. Form submissions store answers per form in `form_responses.answers`; older submissions without answers continue to display values from `students.custom_data`.

The mobile forgot-password screen describes the app's existing recovery process: students ask their CR to reset their password, and CRs contact their system administrator. Self-service email recovery is not enabled for the app's ERP-ID login flow.

The mobile package's `postinstall` script applies a compatibility patch for a NativeWind development warning that could crash while serializing Expo Router props. After dependency changes, restart Expo with `npx expo start -c` so Metro loads the patched module.
