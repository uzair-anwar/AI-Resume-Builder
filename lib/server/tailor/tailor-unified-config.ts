import "server-only";

/** Timeouts and limits for the unified `POST /api/tailor` path. */

export const UNIFIED_TAILOR_HTTP_TIMEOUT_MS = 18_000;

export const UNIFIED_TAILOR_MAX_ELAPSED_MS = 55_000;

/** In-provider validation fix loops (not the separate fix pass). */
export const UNIFIED_TAILOR_MAX_FIX_LOOPS = 1;

/** Max providers to try per unified call when client allows fallback. */
export const UNIFIED_TAILOR_MAX_PROVIDERS = 2;

export const UNIFIED_TAILOR_MAX_TOKENS = 4_096;
