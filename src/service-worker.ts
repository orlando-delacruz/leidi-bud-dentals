/// <reference lib="webworker" />

import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';

const CACHE_NAME = `leidi-buds-${version}`;
const OFFLINE_URL = '/offline-fallback.html';

const STATIC_ASSETS = new Set(
  [...immutable.map(({ path }) => path), ...assets.map(({ path }) => path)].map((path) =>
    path.startsWith('/') ? path : `/${path}`
  )
);

// Only these public pages may be stored in the browser cache.
const PUBLIC_PAGES = new Set(['/', '/book', '/offline']);

// Staff data, API responses, auth callbacks and provider endpoints must never
// enter the offline cache. Public pages are excluded as well when the response
// itself says private or no-store.
const PRIVATE_PREFIXES = ['/staff', '/api', '/auth', '/.well-known'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll([...STATIC_ASSETS]);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter((key) => key.startsWith('leidi-buds-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (isPrivatePath(url.pathname)) return;

  if (STATIC_ASSETS.has(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});

async function handleNavigation(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const cache = await caches.open(CACHE_NAME);

  if (PUBLIC_PAGES.has(normalizePath(url.pathname))) {
    try {
      const response = await fetch(request);

      if (canCache(response)) {
        await cache.put(request, response.clone());
      }

      return response;
    } catch {
      const cached = await cache.match(request);
      if (cached) return cached;
    }
  } else {
    try {
      return await fetch(request);
    } catch {
      // Fall through to the generic offline page. Private routes are never cached.
    }
  }

  return offlineFallback(cache);
}

async function cacheFirst(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);

  if (cached) return cached;

  try {
    const response = await fetch(request);

    if (canCache(response)) {
      await cache.put(request, response.clone());
    }

    return response;
  } catch {
    return offlineFallback(cache);
  }
}

async function offlineFallback(cache: Cache): Promise<Response> {
  const cached = await cache.match(OFFLINE_URL);

  if (cached) return cached;

  return new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><title>Offline</title><body><h1>You are offline</h1><p>Reconnect and try again.</p></body></html>',
    {
      status: 503,
      headers: { 'content-type': 'text/html; charset=utf-8' }
    }
  );
}

function canCache(response: Response): boolean {
  if (!response.ok || response.type !== 'basic') return false;

  const cacheControl = response.headers.get('cache-control') ?? '';
  return !/no-store|private/i.test(cacheControl);
}

function isPrivatePath(pathname: string): boolean {
  const normalized = normalizePath(pathname);
  return PRIVATE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

function normalizePath(pathname: string): string {
  if (pathname === '/') return '/';
  return pathname.replace(/\/+$/, '');
}
