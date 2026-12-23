// Verifies the private demo database boundary through the Data API, without
// using the web application. Run with `npm run verify:demo` after enabling the
// boundary in the separate demo Supabase project.

import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { loadEnv } from 'vite';

const env = { ...loadEnv('demo', process.cwd(), ''), ...process.env };

const url = env.DEMO_SUPABASE_URL;
const key = env.DEMO_SUPABASE_PUBLISHABLE_KEY;
const allowedEmail = env.DEMO_ALLOWED_EMAIL;
const allowedPassword = env.DEMO_ALLOWED_PASSWORD;
const deniedEmail = env.DEMO_DENIED_EMAIL;
const deniedPassword = env.DEMO_DENIED_PASSWORD;

if (!url || !key) {
  console.log(
    'SKIP set DEMO_SUPABASE_URL and DEMO_SUPABASE_PUBLISHABLE_KEY to verify the hosted demo boundary.'
  );
  process.exit(0);
}

if (!allowedEmail || !allowedPassword || !deniedEmail || !deniedPassword) {
  console.log(
    'SKIP set both demo account credential pairs (DEMO_ALLOWED_* and DEMO_DENIED_*) to verify the hosted demo boundary.'
  );
  process.exit(0);
}

const checks = [];

function record(name, status, detail = '') {
  checks.push({ name, status });
  const suffix = detail ? ` - ${detail}` : '';
  console.log(`${status} ${name}${suffix}`);
}

function isDenied(error, data) {
  return Boolean(error) || (Array.isArray(data) && data.length === 0);
}

function isBoundaryDenial(error) {
  if (!error) return false;
  const message = error.message ?? '';
  return (
    error.code === '42501' ||
    /demo access is restricted/i.test(message) ||
    /permission denied/i.test(message)
  );
}

function dateInZone(timeZone, daysAhead) {
  const target = new Date(Date.now() + daysAhead * 86_400_000);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(target);
  const values = Object.fromEntries(
    parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value])
  );
  return `${values.year}-${values.month}-${values.day}`;
}

function client() {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

async function signIn(supabase, email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error;
}

const anon = client();
const allowed = client();

const allowedSignInError = await signIn(allowed, allowedEmail, allowedPassword);
if (allowedSignInError) {
  record('allowed demo account signs in', 'FAIL', allowedSignInError.message);
} else {
  record('allowed demo account signs in', 'PASS');
}

const branchResult = await allowed
  .from('branches')
  .select('id, time_zone')
  .eq('active', true)
  .order('name')
  .limit(1);

const branch = branchResult.data?.[0];
record(
  'allowed user can read active branches',
  !branchResult.error && Boolean(branch) ? 'PASS' : 'FAIL',
  branchResult.error?.message
);

if (branch) {
  const offeringResult = await allowed
    .from('branch_services')
    .select('service_id')
    .eq('branch_id', branch.id)
    .eq('online_booking_enabled', true)
    .limit(1);

  const serviceId = offeringResult.data?.[0]?.service_id;
  record(
    'allowed user can read an online service',
    !offeringResult.error && Boolean(serviceId) ? 'PASS' : 'FAIL',
    offeringResult.error?.message
  );

  if (serviceId) {
    let localDate = dateInZone(branch.time_zone ?? 'Asia/Manila', 30);
    let allowedSlots = null;

    // Find a date with open slots so the anonymous availability check is meaningful.
    for (const daysAhead of [1, 2, 3, 4, 5, 6, 7, 14, 30]) {
      const candidate = dateInZone(branch.time_zone ?? 'Asia/Manila', daysAhead);
      const result = await allowed.rpc('get_available_slots', {
        p_branch_id: branch.id,
        p_service_id: serviceId,
        p_local_date: candidate
      });

      if (!result.error) {
        localDate = candidate;
        allowedSlots = result;
        if ((result.data ?? []).length > 0) break;
      }
    }

    record(
      'allowed user can read availability',
      allowedSlots && !allowedSlots.error ? 'PASS' : 'FAIL',
      allowedSlots?.error?.message
    );

    // A date outside the booking window cannot create a record if a caller is
    // mistakenly allowed through.
    const deniedStart = `${dateInZone(branch.time_zone ?? 'Asia/Manila', 400)}T03:00:00Z`;

    const anonBranches = await anon
      .from('branches')
      .select('id')
      .eq('active', true)
      .limit(1);
    record(
      'anonymous clinic configuration read is denied',
      isDenied(anonBranches.error, anonBranches.data) ? 'PASS' : 'FAIL',
      anonBranches.error?.message
    );

    const anonBooking = await anon.rpc('request_guest_appointment', {
      p_operation_key: randomUUID(),
      p_branch_id: branch.id,
      p_service_id: serviceId,
      p_starts_at: deniedStart,
      p_patient_name: 'Demo Boundary Check',
      p_patient_phone: '+639000000000',
      p_patient_email: null
    });
    record(
      'anonymous booking is denied',
      isBoundaryDenial(anonBooking.error) ? 'PASS' : 'FAIL',
      anonBooking.error?.message ?? 'booking unexpectedly succeeded'
    );

    if (allowedSlots && !allowedSlots.error && (allowedSlots.data ?? []).length > 0) {
      const anonSlots = await anon.rpc('get_available_slots', {
        p_branch_id: branch.id,
        p_service_id: serviceId,
        p_local_date: localDate
      });
      record(
        'anonymous availability is denied',
        isDenied(anonSlots.error, anonSlots.data) ? 'PASS' : 'FAIL',
        anonSlots.error?.message
      );
    } else {
      record('anonymous availability is denied', 'SKIP', 'no open slots on the sample date');
    }

    const denied = client();
    const deniedSignInError = await signIn(denied, deniedEmail, deniedPassword);

    if (deniedSignInError) {
      record('denied demo account signs in', 'FAIL', deniedSignInError.message);
    } else {
      record('denied demo account signs in', 'PASS');

      const deniedBranches = await denied
        .from('branches')
        .select('id')
        .eq('active', true)
        .limit(1);
      record(
        'denied user cannot read clinic configuration',
        isDenied(deniedBranches.error, deniedBranches.data) ? 'PASS' : 'FAIL',
        deniedBranches.error?.message
      );

      const deniedBooking = await denied.rpc('request_guest_appointment', {
        p_operation_key: randomUUID(),
        p_branch_id: branch.id,
        p_service_id: serviceId,
        p_starts_at: deniedStart,
        p_patient_name: 'Demo Boundary Check',
        p_patient_phone: '+639000000000',
        p_patient_email: null
      });
      record(
        'denied user cannot book',
        isBoundaryDenial(deniedBooking.error) ? 'PASS' : 'FAIL',
        deniedBooking.error?.message ?? 'booking unexpectedly succeeded'
      );
    }
  }
}

const failed = checks.filter((check) => check.status === 'FAIL').length;
const skipped = checks.filter((check) => check.status === 'SKIP').length;
const passed = checks.filter((check) => check.status === 'PASS').length;

console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped.`);
process.exit(failed > 0 ? 1 : 0);
