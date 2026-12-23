import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value;

// Supabase's Vercel connection names these without the PUBLIC_ prefix.
const orFrom = (name: string) => (value: string | undefined) => value || process.env[name];

export const variables = defineEnvVars({
  APP_ENV: {
    schema: optional,
    description: 'Runtime mode: local, demo, or live.'
  },
  MESSAGING_MODE: {
    schema: optional,
    description: 'Delivery mode: simulated or live.'
  },
  DEMO_ALLOWED_USER_IDS: {
    schema: optional,
    description: 'Comma-separated auth user IDs allowed to use the private demo.'
  },
  DELIVERY_RECEIPT_SECRET: {
    schema: optional,
    description: 'Shared secret for verified delivery-provider receipt signatures.'
  },
  PUBLIC_SUPABASE_URL: {
    public: true,
    schema: orFrom('SUPABASE_URL'),
    description: 'Supabase project URL for browser and server clients.'
  },
  PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
    public: true,
    schema: orFrom('SUPABASE_PUBLISHABLE_KEY'),
    description: 'Supabase publishable key for browser and server clients.'
  },
  SUPABASE_SECRET_KEY: {
    schema: optional,
    description: 'Server-only Supabase secret key.'
  }
});
