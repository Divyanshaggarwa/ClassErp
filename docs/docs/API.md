# API Contracts

Clients use `supabase-js`. All mutations are RPCs. Types come from `npm run db:types`.

## 1. RPC reference
| RPC | Caller | Args | Returns | Error codes |
|---|---|---|---|---|
| `start_session` | CR | `p_subject_id` | `Session` | `FORBIDDEN` |
| `end_session` | CR | `p_session_id` | `Session` | `FORBIDDEN`, `NOT_FOUND` |
| `resume_session` | CR | `p_session_id` | `Session` + passkey | `FORBIDDEN`, `NOT_FOUND` |
| `extend_session` | CR | `p_session_id`, `p_minutes` | `Session` | `FORBIDDEN`, `SESSION_ENDED` |
| `mark_attendance` | Any | `p_session_id`, `p_passkey` | `{ ok, code, attempts_left? }` | `FORBIDDEN`, `PROFILE_INCOMPLETE`, `SESSION_ENDED`, `LOCKED`, `WRONG_PASSKEY`, `REVOKED_BY_CR` |
| `cr_set_attendance` | CR | `p_session_id`, `p_student_id`, `p_present`, `p_note?` | `Attendance` | `FORBIDDEN` |
| `complete_profile` | Any | `p_father_name`, `p_contact`, `p_exam_roll_no`, `p_email?` | `User` | `VALIDATION`, `DUPLICATE_EXAM_ROLL` |
| `acknowledge_password_changed` | Any | – | `User` | – |
| `touch_last_seen` | Any | – | – | – |
| `student_directory` / `student_detail` | CR | `p_student_id?` | rows | `FORBIDDEN` |
| `my_history` / `my_subject_stats` | Any | filters | rows | – |
| `list_exports` / `resume_eligible` | CR | `p_session_id?` | rows / bool | `FORBIDDEN` |
| `get_live_session` | Any | – | `Session \| null` | – |
| `session_roster` | CR | `p_session_id` | rows sorted by `serial_no` | `FORBIDDEN` |
| `attendance_stats` | CR | – | stats JSON | `FORBIDDEN` |
| `server_time` | Any | – | `timestamptz` | – |

Example:
```ts
const { data } = await supabase.rpc('mark_attendance', { p_session_id: id, p_passkey: code });
if (!data.ok) showError(errorMessage(data.code, data.attempts_left));
```

## 2. Reading the passkey (CR)
```ts
supabase.from('session_secrets').select('passkey').eq('session_id', id).single(); // RLS: CR only
```

## 3. Realtime
```ts
supabase.channel(`board:${sessionId}`)
  .on('postgres_changes',
      { event: '*', schema: 'public', table: 'attendance', filter: `session_id=eq.${sessionId}` },
      (payload) => queryClient.invalidateQueries({ queryKey: ['roster', sessionId] }))
  .subscribe();
```

## 4. Countdown with server time
```ts
const offset = Date.parse(await serverTime()) - Date.now();   // measure once, refresh on reconnect
const msLeft = Date.parse(session.expires_at) - (Date.now() + offset);
```

## 5. Export endpoint
`GET /api/sessions/{id}/export`

| Query | Values | Default |
|---|---|---|
| `cols` | comma list from `serial,erp,name,examroll,father,contact,email,status,signature` | `serial,erp,name,status` |
| `format` | `pdf` \| `csv` | `pdf` |
| `scope` | `present` \| `all` | `present` |

Headers: `Authorization: Bearer <access_token>` (mobile) or session cookie (web).
Side effects: the file is uploaded to the private `exports` bucket and a `session_exports` row is created (audit `export_created`). Response header `X-Export-Id` identifies it.
Responses: `200 application/pdf` (or `text/csv`) · `401` no/invalid token · `403` not a CR · `400` invalid column · `404` session not found.

## 6. Error mapping (`packages/shared/errors.ts`)
| Code | User message |
|---|---|
| `WRONG_PASSKEY` | Incorrect code. {n} attempts left. |
| `LOCKED` | Too many attempts. Ask your CR to mark you present. |
| `SESSION_ENDED` | This session has ended. |
| `PROFILE_INCOMPLETE` | Finish your profile to mark attendance. |
| `REVOKED_BY_CR` | Your CR has marked you absent. Talk to them to resolve it. |
| `DUPLICATE_EXAM_ROLL` | This exam roll number is already registered. Check it or contact your CR. |
| `FORBIDDEN` | You don't have access to this action. |
| network | You're offline. Check your connection and try again. |

## 7. Exports library
`GET /api/exports?sessionId=` → list (CR). `GET /api/exports/{id}/download` → verifies CR, returns a 60-second signed URL (or streams the file).

## 8. Admin: reset password (CR only)
`POST /api/admin/students/{id}/reset-password`
Verifies the JWT and `role = 'cr'`, then with `service_role` sets the user's auth password to their ERP ID, sets `must_change_password = true`, `profile_completed` unchanged, writes `audit_log` (`password_reset`). Returns `204`. Needed because pseudo-emails cannot receive reset links.

## 9. Push notifications (optional, Phase 8)
Register token: upsert into `push_tokens`. On `start_session`/`resume_session`, a database webhook calls an Edge Function that sends "Data Structures attendance is live" via Expo push to all tokens. "Remind absent students" (CR) sends to tokens of students currently absent.
