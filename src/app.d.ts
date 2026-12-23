import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { StaffProfile, StaffSession } from '#lib/types.ts';

declare global {
  namespace App {
    interface Locals {
      supabase: SupabaseClient | null;
      user: User | null;
      staff: StaffProfile | null;
      staffSession: StaffSession | null;
      branchIds: string[];
      isOwner: boolean;
      appEnv: 'local' | 'demo' | 'live';
    }
    // interface Error {}
    // interface PageData {}
    interface PageState {
      /** The open question on the phone booking screen. */
      bookingStep?: string;
    }
    // interface Platform {}
  }
}

export {};
