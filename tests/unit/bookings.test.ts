import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { parseGuestBookingInput, requestGuestBooking } from '#lib/server/bookings.ts';

const draft = {
  operationKey: 'c0000000-0000-4000-8000-000000000001',
  branchId: 'd0000000-0000-4000-8000-000000000001',
  serviceId: 'd0000000-0000-4000-8000-000000000002',
  startsAt: '2027-01-04T01:00:00.000Z',
  patientName: '  Maria Santos  ',
  patientPhone: '+63 900 000 0001',
  patientEmail: '  maria@example.test  '
};

describe('parseGuestBookingInput', () => {
  it('trims details and normalizes the phone number', () => {
    const result = parseGuestBookingInput(draft);

    expect(result).toEqual({
      ok: true,
      value: {
        operationKey: draft.operationKey,
        branchId: draft.branchId,
        serviceId: draft.serviceId,
        startsAt: draft.startsAt,
        patientName: 'Maria Santos',
        patientPhone: '+639000000001',
        patientEmail: 'maria@example.test'
      }
    });
  });

  it('requires a name and at least one contact channel', () => {
    const result = parseGuestBookingInput({
      ...draft,
      patientName: ' ',
      patientPhone: '',
      patientEmail: ''
    });

    expect(result).toEqual({
      ok: false,
      fields: { name: 'required', contact: 'required' }
    });
  });

  it('rejects invalid details', () => {
    const result = parseGuestBookingInput({
      ...draft,
      operationKey: 'not-a-uuid',
      startsAt: 'not-a-time',
      patientPhone: '123',
      patientEmail: 'not-an-email'
    });

    expect(result).toEqual({
      ok: false,
      fields: {
        operationKey: 'invalid',
        time: 'invalid',
        phone: 'invalid',
        email: 'invalid'
      }
    });
  });
});

describe('requestGuestBooking', () => {
  it('returns the appointment reference', async () => {
    const rpc = vi.fn(async () => ({ data: 'appointment-1', error: null }));
    const supabase = { rpc } as unknown as SupabaseClient;

    await expect(requestGuestBooking(supabase, draft)).resolves.toEqual({
      ok: true,
      appointmentId: 'appointment-1'
    });
  });

  it('reports a changed operation payload', async () => {
    const rpc = vi.fn(async () => ({
      data: null,
      error: { code: '23505', message: 'Operation key reused' }
    }));
    const supabase = { rpc } as unknown as SupabaseClient;

    await expect(requestGuestBooking(supabase, draft)).resolves.toEqual({
      ok: false,
      code: 'operation_mismatch'
    });
  });

  it('refreshes availability after a booking conflict', async () => {
    const rpc = vi.fn(async (name: string) => {
      if (name === 'get_available_slots') {
        return {
          data: [{ starts_at: '2027-01-04T01:15:00.000Z' }],
          error: null
        };
      }

      return {
        data: null,
        error: { code: '23514', message: 'The requested time is no longer available.' }
      };
    });

    const maybeSingle = vi.fn(async () => ({
      data: { time_zone: 'Asia/Manila' },
      error: null
    }));
    const from = vi.fn(() => ({
      select: () => ({
        eq: () => ({ maybeSingle })
      })
    }));

    const supabase = { rpc, from } as unknown as SupabaseClient;

    await expect(requestGuestBooking(supabase, draft)).resolves.toEqual({
      ok: false,
      code: 'unavailable',
      slots: ['2027-01-04T01:15:00.000Z']
    });
  });
});

describe('patient note', () => {
  it('is trimmed, sent only when written, and limited to 300 characters', () => {
    const written = parseGuestBookingInput({ ...draft, patientNote: '  Implants?  ' });
    expect(written).toMatchObject({ ok: true, value: { patientNote: 'Implants?' } });

    const long = parseGuestBookingInput({ ...draft, patientNote: 'a'.repeat(301) });
    expect(long).toMatchObject({ ok: false, fields: { note: 'invalid' } });
  });

  it('asks for the message when the database requires one', async () => {
    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: null, error: { code: '22004' } })
    } as unknown as SupabaseClient;

    expect(await requestGuestBooking(supabase, draft)).toEqual({
      ok: false,
      code: 'invalid_input',
      fields: { note: 'required' }
    });
  });
});
