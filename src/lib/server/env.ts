import {
  APP_ENV,
  DELIVERY_RECEIPT_SECRET,
  DEMO_ALLOWED_USER_IDS,
  MESSAGING_MODE,
  SUPABASE_SECRET_KEY
} from '$app/env/private';
import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import { parseConfig } from '#lib/server/config.ts';

// Evaluated once when the server starts. Invalid combinations fail closed.
export const config = parseConfig({
  APP_ENV,
  DELIVERY_RECEIPT_SECRET,
  MESSAGING_MODE,
  DEMO_ALLOWED_USER_IDS,
  SUPABASE_SECRET_KEY,
  PUBLIC_SUPABASE_URL,
  PUBLIC_SUPABASE_PUBLISHABLE_KEY
});
