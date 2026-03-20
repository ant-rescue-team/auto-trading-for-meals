import { NextRequest, NextResponse } from 'next/server';
import { getCachedBffJson, proxySpringGetJson } from '@/lib/server/bffProxy';

const CACHE_TTL_MS = 1000 * 60 * 60;
const CACHE_KEY_PREFIX = 'bff:symbols:sector-hierarchy';

const buildCacheKey = (params: URLSearchParams): string => {
  const market = params.get('market') ?? '';
  const universes = params.get('universes') ?? '';
  return `${CACHE_KEY_PREFIX}:${market}:${universes}`;
};

const toForwardParams = (source: URLSearchParams): URLSearchParams => {
  const next = new URLSearchParams();
  const market = source.get('market');
  const universes = source.get('universes');
  if (market) next.set('market', market);
  if (universes) next.set('universes', universes);
  return next;
};

export async function GET(req: NextRequest) {
  const forwardParams = toForwardParams(req.nextUrl.searchParams);
  const cacheKey = buildCacheKey(forwardParams);

  try {
    const payload = await getCachedBffJson(cacheKey, CACHE_TTL_MS, async () => {
      const response = await proxySpringGetJson(
        req,
        '/api/symbols/sector-hierarchy',
        forwardParams,
      );
      if (!response.ok) {
        throw {
          status: response.status,
          payload: response.payload,
        };
      }
      return response.payload;
    });

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=300',
      },
    });
  } catch (error) {
    if (typeof error === 'object' && error && 'status' in error) {
      const status = (error as { status?: number }).status ?? 500;
      const payload = (error as { payload?: unknown }).payload ?? {
        message: 'BFF proxy request failed',
      };
      return NextResponse.json(payload, { status });
    }
    return NextResponse.json(
      { message: 'BFF proxy request failed' },
      { status: 500 },
    );
  }
}

