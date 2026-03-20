import { NextRequest } from 'next/server';

type BffCacheEntry<T> = {
  data: T;
  expiresAt: number;
  promise?: Promise<T>;
};

type GlobalBffCache = Map<string, BffCacheEntry<unknown>>;

const globalScope = globalThis as typeof globalThis & {
  __ATM_BFF_CACHE__?: GlobalBffCache;
};

const bffCache: GlobalBffCache = globalScope.__ATM_BFF_CACHE__ ?? new Map();
if (!globalScope.__ATM_BFF_CACHE__) {
  globalScope.__ATM_BFF_CACHE__ = bffCache;
}

const SPRING_API_BASE_URL =
  process.env.INTERNAL_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:8080';

const cloneJsonValue = <T>(value: T): T => {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
};

export const getCachedBffJson = async <T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> => {
  const now = Date.now();
  const cached = bffCache.get(key) as BffCacheEntry<T> | undefined;

  if (cached && cached.expiresAt > now) {
    return cloneJsonValue(cached.data);
  }

  if (cached?.promise) {
    return cloneJsonValue(await cached.promise);
  }

  const loadingPromise = loader()
    .then((data) => {
      bffCache.set(key, {
        data,
        expiresAt: Date.now() + ttlMs,
      });
      return data;
    })
    .finally(() => {
      const latest = bffCache.get(key) as BffCacheEntry<T> | undefined;
      if (!latest) return;
      delete latest.promise;
      bffCache.set(key, latest);
    });

  bffCache.set(key, {
    data: cached?.data as T,
    expiresAt: cached?.expiresAt ?? 0,
    promise: loadingPromise,
  });

  return cloneJsonValue(await loadingPromise);
};

export const buildSpringUrl = (
  springPath: string,
  searchParams?: URLSearchParams,
): string => {
  const normalizedPath = springPath.startsWith('/') ? springPath : `/${springPath}`;
  const url = new URL(normalizedPath, SPRING_API_BASE_URL);
  if (searchParams) {
    url.search = searchParams.toString();
  }
  return url.toString();
};

export const proxySpringGetJson = async (
  req: NextRequest,
  springPath: string,
  searchParams?: URLSearchParams,
): Promise<{ ok: boolean; status: number; payload: unknown }> => {
  const url = buildSpringUrl(springPath, searchParams);
  const headers = new Headers();
  headers.set('accept', 'application/json');

  const authorization = req.headers.get('authorization');
  if (authorization) {
    headers.set('authorization', authorization);
  }

  const cookie = req.headers.get('cookie');
  if (cookie) {
    headers.set('cookie', cookie);
  }

  const response = await fetch(url, {
    method: 'GET',
    headers,
    cache: 'no-store',
  });

  const text = await response.text();
  let payload: unknown = text;
  if ((response.headers.get('content-type') ?? '').includes('application/json')) {
    try {
      payload = text.length > 0 ? JSON.parse(text) : {};
    } catch {
      payload = text;
    }
  }

  return {
    ok: response.ok,
    status: response.status,
    payload,
  };
};

