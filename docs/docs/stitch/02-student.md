# 02 · Student Experience

Prepend the **Style block**. Mobile nav tabs: **Home · History · Profile**. Web: sidebar with the same three items.

## S4 · Student Home (dashboard) — two states
```
Screen: Student Home. Greeting "Good morning, Aarav" with class roll chip "Roll 1".
STATE A (a session is live): a prominent card at the top with a pulsing LIVE chip, subject "Data Structures", a circular countdown ring "11:42 left", and a big primary button "Enter passkey". 
STATE B (no live session): calm card "No active session. You'll see it here the moment your CR starts one."
Below: "My attendance" card with a large circular percentage ring (e.g. 82%) and a one-line insight ("You're above 75%. Keep it up."). Then "By subject" list of 7 subjects, each with a progress bar coloured green >=75%, amber 60-74%, red <60%, and "present/held" numbers (e.g. 14/16). One subject in red shows a hint "Attend the next 3 sessions to reach 75%".
Then "Recent sessions" list (last 5) with date, subject, and status chip Present / Absent / Late. "View all" link.
Web: two-column layout (left: live card + recent; right: attendance ring + subject bars). Mobile: single scroll column.
```

## S5 · Enter passkey (include 5 result states)
```
Screen: Enter passkey, as a bottom sheet on mobile and a centered dialog on web. Header with subject and small timer "11:42 left". Six large numeric boxes, numeric keypad visible on mobile, auto-submits on the sixth digit.
Generate these variants: (1) empty, (2) filled/submitting with spinner, (3) SUCCESS: large green check animation, big green "PRESENT" chip, "Marked at 11:31 AM", button Done, (4) WRONG CODE: boxes in red with shake, helper "Incorrect code. 3 attempts left.", (5) LOCKED: lock icon, "Too many attempts. Ask your CR to mark you present." Also (6) SESSION ENDED: neutral flag icon "This session has ended."
```

## S6 · Session history
```
Screen: My attendance history. Top: segmented filters "All / Present / Absent" and a subject dropdown plus month selector. Summary strip: "Held 62 · Present 51 · Absent 11".
List grouped by date (Today, Yesterday, 18 Oct...). Each row: subject, time range "11:30–11:45 AM", status chip (Present with check, Absent with x, Late with clock), and small text "Marked at 11:31" for present rows. Tapping a row opens the detail.
Include empty state ("No sessions yet") and skeleton loading rows. Web: table-like rows with a right-side filter panel. Mobile: cards list with sticky filter bar.
```

## S7 · Session detail (student view)
```
Screen: Session detail for one session. Header: subject, date, time range. Large status banner: green "You were PRESENT" with "Marked at 11:31 AM via passkey" OR red "You were ABSENT" with note "If this is a mistake, talk to your CR." If marked by CR override show chip "Updated by CR". Below: class stats for that session (Present 38 / Absent 15 as a simple bar, without names).
```

## S8 · Student profile and settings
```
Screen: Profile. Avatar with initials, name, Class roll, ERP ID, University roll number, Father's name, mobile, email. "Edit" for father's name, mobile, email. Theme selector as segmented control: Light / Dark / System. Change password row. "Sign out" destructive ghost button. Footer with app version.
```
