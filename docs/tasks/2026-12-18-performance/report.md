# Performance report (2026-12-18)

## Root cause
Two Next dev servers (ports 3000 PID 44232, 2.6 GB RAM, and 3001 PID 45820, 1.1 GB) run from the same project directory and share one .next cache. They corrupt and invalidate each other's compiled output, causing constant recompiles (about 1,900 modules per route), ChunkLoadError, missing vendor-chunks, /api/auth/session 500s, and multi-second warm responses. Both processes are owner-owned; the feliz account gets Access denied on taskkill, so the owner must stop both once, delete .next, and start a single server.

## Measured before (port 3000, warm runs)
Home 2.9-4.2s, login about 1.0s, admin 0.22s, services 0.5-1.5s, store 1.1s after 7.4s cold, nexbot 0.19s, products API 1.35s and 575 KB, session 500 in 2.2s, health 0.17s, chat local 0.21s. Cold compile per route 1.2-2.1s is normal Next dev behavior; production build serves precompiled pages far faster.

## Code fixes applied
- Products list API: explicit select without LongText long descriptions and gallery (detail endpoint unchanged), relation counts via SQL _count instead of loading every favorite/wishlist/review id.
- next.config: experimental.optimizePackageImports for lucide-react and framer-motion.
- Hero video already has poster and reduced-motion gate; NexBot matcher measured about 5-18 ms, chat API 0.21s warm, not a bottleneck.

## Owner action
Stop PIDs 44232 and 45820, delete .next, run one npm run dev. Optionally try next dev --turbopack afterwards for faster dev compiles.

## After code fixes (still under dual-server contention)
Products API 575 KB to 123 KB, warm 1.35s to 0.44s; pageSize=100 101 KB, 0.35s. Full benefit requires the single-server restart above. tsc 1 baseline error, verify-project PASS.

## Code-side speed pass (2026-12-18 evening)
- Categories API: field select, 60s in-memory cache, Cache-Control public max-age=60 stale-while-revalidate=300.
- Products API: public pages cached 30s in memory keyed by page/pageSize/search with Cache-Control; admin bypasses; card descriptions truncated to 300 chars (detail endpoint unchanged).
- Home featured store: fetches 48 products instead of 100 (payload 103 KB to 37 KB), renders only the active tab carousel instead of every tab with all images in the DOM.
- Favorites: home/store use ?ids=1 lightweight id list, only when authenticated; full list selects card fields instead of whole product rows.
- External product images load direct (unoptimized) with placeholder onError, so broken upstream hosts no longer stall the Next image proxy (one 10.4s 500 observed); local images still optimized, sizes set, lazy by default.
- NexBot widget dynamic-imported (ssr false) on home and store; fonts display swap.
- package.json adds dev:turbo (next dev --turbopack) as an option; default dev unchanged. Not run live because two owner dev servers already occupy 3000/3001 sharing .next.
- Measured under dual-server contamination: categories warm 266ms to 156ms cached, products pageSize=48 274-458ms/38.7 KB to 314-330ms/36.8 KB cached, home warm 3.6-4.1s to 2.5s, store warm 1.5-3.8s to 1.24s. First hits include dev recompiles and one transient 404 from shared-cache races.
- tsc exactly 1 baseline error, verify-project PASS, routes /, /store/, /nexbot/ 200, featured API returns 48 of 115 with names/prices.
- Remaining owner step: stop both duplicate dev servers (current PIDs from parent report), delete .next, start one server (optionally npm run dev:turbo), then compare; production npm run build + npm start will be far faster than dev.
