import { describe, expect, it } from 'vitest';
import { parseConfig } from '#lib/server/config.ts';

describe('parseConfig', () => {
  it('defaults to local mode with simulated messaging', () => {
    expect(parseConfig({})).toMatchObject({
      appEnv: 'local',
      isDemo: false,
      messagingMode: 'simulated',
      simulatedMessaging: true
    });
  });

  it('marks demo mode and keeps messaging simulated', () => {
    expect(parseConfig({ APP_ENV: 'demo' })).toMatchObject({
      appEnv: 'demo',
      isDemo: true,
      simulatedMessaging: true
    });
  });

  it('rejects live messaging in demo mode', () => {
    expect(() => parseConfig({ APP_ENV: 'demo', MESSAGING_MODE: 'live' })).toThrow(
      'MESSAGING_MODE=live requires APP_ENV=live'
    );
  });

  it('rejects live messaging outside the live environment', () => {
    expect(() => parseConfig({ APP_ENV: 'local', MESSAGING_MODE: 'live' })).toThrow(
      'MESSAGING_MODE=live requires APP_ENV=live'
    );
  });

  it('allows live messaging in live mode', () => {
    expect(parseConfig({ APP_ENV: 'live', MESSAGING_MODE: 'live' })).toMatchObject({
      appEnv: 'live',
      messagingMode: 'live',
      simulatedMessaging: false
    });
  });

  it('defaults live mode to simulated messaging', () => {
    expect(parseConfig({ APP_ENV: 'live' })).toMatchObject({
      appEnv: 'live',
      simulatedMessaging: true
    });
  });

  it('rejects unknown app environments', () => {
    expect(() => parseConfig({ APP_ENV: 'staging' })).toThrow(
      'APP_ENV must be one of: local, demo, live'
    );
  });

  it('rejects unknown messaging modes', () => {
    expect(() => parseConfig({ MESSAGING_MODE: 'real' })).toThrow(
      'MESSAGING_MODE must be one of: simulated, live'
    );
  });

  it('separates public and server-only Supabase settings', () => {
    expect(
      parseConfig({
        PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
        PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'public-key',
        SUPABASE_SECRET_KEY: 'server-key'
      }).supabase
    ).toEqual({
      url: 'https://demo.supabase.co',
      publishableKey: 'public-key',
      secretKey: 'server-key'
    });
  });

  it('treats blank settings as missing', () => {
    expect(parseConfig({ PUBLIC_SUPABASE_URL: '   ' }).supabase).toEqual({
      url: undefined,
      publishableKey: undefined,
      secretKey: undefined
    });
  });

  it('reads the server-only delivery receipt secret', () => {
    expect(parseConfig({ DELIVERY_RECEIPT_SECRET: ' receipt-secret ' }).delivery).toEqual({
      receiptSecret: 'receipt-secret'
    });
    expect(parseConfig({}).delivery.receiptSecret).toBeUndefined();
  });

  it('parses comma-separated demo user ids', () => {
    expect(parseConfig({ DEMO_ALLOWED_USER_IDS: 'user-a, user-b ,' }).demoAllowedUserIds).toEqual([
      'user-a',
      'user-b'
    ]);
  });

  it('denies everyone in the demo by default', () => {
    expect(parseConfig({ APP_ENV: 'demo' }).demoAllowedUserIds).toEqual([]);
  });
});
