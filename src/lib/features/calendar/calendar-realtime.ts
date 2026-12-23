import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import {
  CALENDAR_REALTIME_EVENT,
  parseCalendarSignal,
  type CalendarSignal
} from '#lib/features/calendar/calendar-signal.ts';

export type CalendarRealtimeStatus = 'connecting' | 'live' | 'offline';

export interface CalendarRealtimeOptions {
  branchId: string;
  onSignal: (signal: CalendarSignal) => void;
  onRefresh: () => void;
  onStatus?: (status: CalendarRealtimeStatus) => void;
}

export interface CalendarRealtimeHandle {
  stop: () => void;
}

interface RealtimeAccess {
  topic: string;
  accessToken: string;
  expiresAt: number;
}

const RETRY_DELAY_MS = 3_000;
const TOKEN_MARGIN_SECONDS = 60;

export function startCalendarRealtime(options: CalendarRealtimeOptions): CalendarRealtimeHandle {
  const { branchId, onSignal, onRefresh, onStatus } = options;

  let stopped = false;
  let connecting = false;
  let accessBlocked = false;
  let client: SupabaseClient | null = null;
  let channel: RealtimeChannel | null = null;
  let access: RealtimeAccess | null = null;
  let accessRequest: Promise<RealtimeAccess | null> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let hasSubscribed = false;
  let status: CalendarRealtimeStatus = 'connecting';

  function setStatus(next: CalendarRealtimeStatus): void {
    if (status === next) return;
    status = next;
    onStatus?.(next);
  }

  async function loadAccess(): Promise<RealtimeAccess | null> {
    if (access && access.expiresAt - TOKEN_MARGIN_SECONDS > Date.now() / 1000) {
      return access;
    }

    if (accessRequest) return accessRequest;

    accessRequest = fetch(`/api/calendar/realtime?branch=${encodeURIComponent(branchId)}`, {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { accept: 'application/json' }
    })
      .then(async (response) => {
        if (response.status === 401 || response.status === 403) {
          accessBlocked = true;
          return null;
        }

        if (!response.ok) return null;

        const data = (await response.json()) as Partial<RealtimeAccess>;

        if (
          typeof data.topic !== 'string' ||
          typeof data.accessToken !== 'string' ||
          typeof data.expiresAt !== 'number'
        ) {
          return null;
        }

        access = {
          topic: data.topic,
          accessToken: data.accessToken,
          expiresAt: data.expiresAt
        };
        return access;
      })
      .catch(() => null)
      .finally(() => {
        accessRequest = null;
      });

    return accessRequest;
  }

  async function getAccessToken(): Promise<string | null> {
    const current = await loadAccess();
    return current?.accessToken ?? null;
  }

  function clearReconnectTimer(): void {
    if (!reconnectTimer) return;
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  function scheduleReconnect(): void {
    if (stopped || accessBlocked || reconnectTimer) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, RETRY_DELAY_MS);
  }

  async function connect(): Promise<void> {
    if (stopped || connecting) return;

    connecting = true;
    clearReconnectTimer();

    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStatus('offline');
        return;
      }

      setStatus('connecting');

      const current = await loadAccess();
      if (stopped) return;

      if (!current) {
        setStatus('offline');
        scheduleReconnect();
        return;
      }

      if (!PUBLIC_SUPABASE_URL || !PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
        setStatus('offline');
        return;
      }

      if (!client) {
        client = createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
          accessToken: getAccessToken,
          realtime: { params: { eventsPerSecond: 2 } }
        });
      }

      // Set the token before joining so the first subscribe is already
      // authorized and does not produce a rejected join.
      await client.realtime.setAuth(current.accessToken);

      if (stopped) return;

      if (channel) {
        const previous = channel;
        channel = null;
        await client.removeChannel(previous);
      }

      const nextChannel = client
        .channel(current.topic, { config: { private: true, broadcast: { self: false } } })
        .on('broadcast', { event: CALENDAR_REALTIME_EVENT }, (message) => {
          if (stopped || channel !== nextChannel) return;

          const signal = parseCalendarSignal(message.payload);
          if (!signal || signal.branchId !== branchId) return;

          onSignal(signal);
        });

      channel = nextChannel;

      nextChannel.subscribe((nextStatus) => {
        if (stopped || channel !== nextChannel) return;

        if (nextStatus === 'SUBSCRIBED') {
          setStatus('live');
          if (hasSubscribed) onRefresh();
          hasSubscribed = true;
          return;
        }

        if (
          nextStatus === 'CHANNEL_ERROR' ||
          nextStatus === 'TIMED_OUT' ||
          nextStatus === 'CLOSED'
        ) {
          setStatus('offline');
          scheduleReconnect();
        }
      });
    } finally {
      connecting = false;
    }
  }

  function handleOnline(): void {
    if (stopped) return;
    accessBlocked = false;
    onRefresh();
    void connect();
  }

  function handleOffline(): void {
    if (stopped) return;
    setStatus('offline');
  }

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  void connect();

  return {
    stop() {
      stopped = true;
      clearReconnectTimer();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);

      const activeChannel = channel;
      const activeClient = client;
      channel = null;
      client = null;

      if (activeClient) {
        if (activeChannel) {
          void activeClient.removeChannel(activeChannel).finally(() => {
            void activeClient.realtime.disconnect();
          });
        } else {
          void activeClient.realtime.disconnect();
        }
      }
    }
  };
}
