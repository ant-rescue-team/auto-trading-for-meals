# BFF Route Template

This folder defines the standard BFF flow:

`React -> Next.js Route Handler -> Spring`

## When to use

- Public or semi-static lists that are requested frequently
- Endpoints that should reuse cache in Next.js server process
- Cases where frontend should not call Spring directly

## Pattern

1. Add a route under `src/app/api/bff/.../route.ts`
2. In the route, call `proxySpringGetJson(...)` from `@/lib/server/bffProxy`
3. Wrap Spring call with `getCachedBffJson(key, ttlMs, loader)`
4. Return proxied payload as-is
5. Client API module calls `/api/bff/...` instead of `http://localhost:8080/...`

## Reusable utilities

- `@/lib/server/bffProxy.ts`
  - `proxySpringGetJson(req, springPath, searchParams?)`
  - `getCachedBffJson(key, ttlMs, loader)`

## Example implemented

- `GET /api/bff/symbols/sector-hierarchy`
  - Route file:
    `src/app/api/bff/symbols/sector-hierarchy/route.ts`
  - Client usage:
    `src/domains/market-data/api/symbolApi.ts` -> `getSectorHierarchy(...)`

