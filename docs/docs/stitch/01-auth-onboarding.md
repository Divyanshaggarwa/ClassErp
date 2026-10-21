# 01 · Auth and Onboarding

Prepend the **Style block** from `00-master-style.md` to each prompt. Generate mobile + web, light + dark.

## S1 · Login
```
Screen: Login. 
Web: centered card (420px) on a soft background; left half optional brand panel with the ClassERP logo and the line "Attendance, done in seconds." Mobile: full-screen, logo at top, form in the middle.
Fields: ERP ID (numeric-friendly), Password with show/hide. Primary button "Sign in". Small text: "First time? Your default password is your ERP ID." Inline error banner for wrong credentials. Theme toggle (sun/moon) top-right. Footer: "Forgot password? Ask your CR to reset it."
```

## S2 · Change password (step 1 of 2)
```
Screen: Change password (forced on first login). Stepper at top: "1 Password · 2 Profile" with step 1 active.
Fields: New password, Confirm password (both with show/hide). Live checklist under the field: "At least 8 characters", "Different from your ERP ID", "Passwords match" with check/circle icons. Strength meter bar. Primary button "Continue" disabled until all rules pass. Friendly helper text: "Choose something only you know."
```

## S3 · Complete profile (step 2 of 2)
```
Screen: Complete profile. Stepper "1 Password ✓ · 2 Profile" with step 2 active.
Top summary card with avatar initials, full name (e.g. "Aarav Sharma"), and two locked read-only fields with lock icons: "Class roll number 1" and "ERP ID 2024001".
Editable fields: Father's name (pre-filled), Mobile number (pre-filled, +91 prefix). Required empty field: "University / exam roll number" with helper "As printed on your admit card or marksheet". Optional field: Personal email.
Required checkbox: "I confirm these details match my university documents."
Primary button "Save and continue" disabled until checkbox ticked and required fields valid. Web: two-column form in a centered card. Mobile: single column, sticky bottom button.
```
