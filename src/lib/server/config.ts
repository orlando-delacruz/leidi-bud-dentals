const APP_ENVIRONMENTS = ['local', 'demo', 'live'] as const;
const MESSAGING_MODES = ['simulated', 'live'] as const;

export type AppEnvironment = (typeof APP_ENVIRONMENTS)[number];
export type MessagingMode = (typeof MESSAGING_MODES)[number];

export interface AppConfig {
  appEnv: AppEnvironment;
  isDemo: boolean;
  messagingMode: MessagingMode;
  simulatedMessaging: boolean;
  demoAllowedUserIds: string[];
  delivery: {
    receiptSecret: string | undefined;
  };
  supabase: {
    url: string | undefined;
    publishableKey: string | undefined;
    secretKey: string | undefined;
  };
}

type Environment = Record<string, string | undefined>;

function readChoice<T extends string>(
  env: Environment,
  name: string,
  allowed: readonly T[],
  fallback: T
): T {
  const value = env[name]?.trim();
  if (!value) return fallback;

  if (!allowed.includes(value as T)) {
    throw new Error(`${name} must be one of: ${allowed.join(', ')}.`);
  }

  return value as T;
}

function readOptional(env: Environment, name: string): string | undefined {
  return env[name]?.trim() || undefined;
}

function readList(env: Environment, name: string): string[] {
  return (env[name] ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

export function parseConfig(env: Environment = process.env): AppConfig {
  const appEnv = readChoice(env, 'APP_ENV', APP_ENVIRONMENTS, 'local');
  const messagingMode = readChoice(env, 'MESSAGING_MODE', MESSAGING_MODES, 'simulated');

  if (messagingMode === 'live' && appEnv !== 'live') {
    throw new Error('MESSAGING_MODE=live requires APP_ENV=live.');
  }

  return {
    appEnv,
    isDemo: appEnv === 'demo',
    messagingMode,
    simulatedMessaging: messagingMode === 'simulated',
    demoAllowedUserIds: readList(env, 'DEMO_ALLOWED_USER_IDS'),
    delivery: {
      receiptSecret: readOptional(env, 'DELIVERY_RECEIPT_SECRET')
    },
    supabase: {
      url: readOptional(env, 'PUBLIC_SUPABASE_URL'),
      publishableKey: readOptional(env, 'PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
      secretKey: readOptional(env, 'SUPABASE_SECRET_KEY')
    }
  };
}
