/**
 * Seeds auth users, `users` rows and subjects.
 * Usage: npx tsx scripts/seed.ts [--force]
 * Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.
 * scripts/students.csv is gitignored: it contains personal data.
 */
import { readFileSync, existsSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const EXPECTED = { total: 53, cr: 2 };
const DOMAIN = process.env.ERP_EMAIL_DOMAIN ?? 'erp.classerp.dev';
const force = process.argv.includes('--force');

const Row = z.object({
  erp_id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  father_name: z.string().trim().min(1),
  contact: z.string().trim().min(1),
  role: z.enum(['student', 'cr']),
});

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const raw = readFileSync('scripts/students.csv', 'utf8');
  const rows = z.array(Row).parse(parse(raw, { columns: true, skip_empty_lines: true, trim: true }));

  const ids = new Set(rows.map((r) => r.erp_id));
  if (ids.size !== rows.length) throw new Error('Duplicate erp_id values in CSV');

  const crCount = rows.filter((r) => r.role === 'cr').length;
  if (!force && (rows.length !== EXPECTED.total || crCount !== EXPECTED.cr)) {
    throw new Error(`Expected ${EXPECTED.total} rows with ${EXPECTED.cr} CRs, got ${rows.length} with ${crCount}. Use --force to override.`);
  }

  // Map existing auth users by email so the script is re-runnable.
  const existing = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    data.users.forEach((u) => u.email && existing.set(u.email, u.id));
    if (data.users.length < 200) break;
  }

  for (const [i, r] of rows.entries()) {
    const email = `${r.erp_id}@${DOMAIN}`;
    let id = existing.get(email);
    if (!id) {
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password: r.erp_id, // forced change on first login
        email_confirm: true,
      });
      if (error) throw new Error(`${r.erp_id}: ${error.message}`);
      id = data.user.id;
    }
    const { error } = await supabase.from('users').upsert(
      {
        id,
        erp_id: r.erp_id,
        serial_no: i + 1,
        name: r.name,
        father_name: r.father_name,
        contact: r.contact,
        role: r.role,
      },
      { onConflict: 'erp_id' },
    );
    if (error) throw new Error(`${r.erp_id}: ${error.message}`);
  }

  if (existsSync('scripts/subjects.json')) {
    const subjects = JSON.parse(readFileSync('scripts/subjects.json', 'utf8'));
    const { error } = await supabase.from('subjects').upsert(subjects, { onConflict: 'code' });
    if (error) throw error;
  }

  console.log(`Seeded ${rows.length} users (${rows.length - crCount} students, ${crCount} CRs).`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
