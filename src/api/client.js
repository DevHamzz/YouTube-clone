import { API_BASE, API_KEY, HAS_KEY } from './config'
import { cacheGet, cacheSet } from './cache'
import { quota } from './quota'

export class ApiError extends Error {
  constructor(message, { status = 0, reason = 'unknown' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.reason = reason
  }
}

const QUOTA_REASONS = new Set(['quotaExceeded', 'dailyLimitExceeded', 'RATE_LIMIT_EXCEEDED'])
const inflight = new Map()

function sortedParams(params) {
  const qs = new URLSearchParams()
  Object.keys(params)
    .sort()
    .forEach((k) => {
      const v = params[k]
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
    })
  return qs
}

/**
 * GET a YouTube Data API v3 endpoint with:
 *  - persistent cache (fresh entries cost 0 quota),
 *  - de-duplication of identical in-flight requests,
 *  - quota accounting + an automatic stop when Google reports the quota is gone,
 *  - stale-cache fallback when the network or API fails.
 */
export async function yt(endpoint, params, { ttl = 10 * 60 * 1000 } = {}) {
  if (!HAS_KEY) throw new ApiError('No YouTube API key configured.', { reason: 'noKey' })

  const qs = sortedParams(params)
  const cacheKey = `${endpoint}?${qs}`
  const hit = cacheGet(cacheKey, ttl)
  if (hit?.fresh) return hit.value

  if (quota.isBlocked()) {
    if (hit) return hit.value
    throw new ApiError('Daily YouTube API quota reached.', { reason: 'quotaExceeded', status: 403 })
  }
  if (inflight.has(cacheKey)) return inflight.get(cacheKey)

  const run = (async () => {
    qs.set('key', API_KEY)
    let res
    try {
      res = await fetch(`${API_BASE}/${endpoint}?${qs}`)
    } catch {
      if (hit) return hit.value
      throw new ApiError("Couldn't reach YouTube.", { reason: 'network' })
    }
    quota.add(endpoint)

    const data = await res.json().catch(() => null)
    if (!res.ok) {
      const err = data?.error
      const reason = err?.errors?.[0]?.reason || err?.details?.[0]?.reason || err?.status || `http${res.status}`
      if (QUOTA_REASONS.has(reason)) quota.block()
      if (hit && res.status !== 400) return hit.value
      throw new ApiError(err?.message || `YouTube API error (${res.status})`, { status: res.status, reason })
    }
    cacheSet(cacheKey, data)
    return data
  })().finally(() => inflight.delete(cacheKey))

  inflight.set(cacheKey, run)
  return run
}

// Short, user-facing explanation for an error (or null when there is none).
export function describeProblem({ hasKey, keyState = 'missing', blocked, error }) {
  if (!hasKey) {
    if (keyState === 'malformed') {
      return {
        title: 'Demo mode',
        text: 'Live YouTube data isn’t connected right now, so you’re seeing sample videos.',
        hint: 'Site owner: VITE_YOUTUBE_API_KEY is set but is not shaped like a Google API key (it should start with “AIza”). Remove any spaces or quotes, then rebuild or redeploy.',
      }
    }
    return {
      title: 'Demo mode',
      text: 'Live YouTube data isn’t connected right now, so you’re seeing sample videos.',
      hint: import.meta.env.PROD
        ? 'Site owner: set VITE_YOUTUBE_API_KEY in your host’s environment variables for the environment being deployed, then redeploy.'
        : 'Add your key as VITE_YOUTUBE_API_KEY in .env and restart the dev server to load real YouTube videos.',
    }
  }
  if (blocked || error?.reason === 'quotaExceeded' || error?.reason === 'dailyLimitExceeded') {
    return {
      title: 'Showing sample videos',
      text: 'The daily limit for live YouTube data has been reached. It resets at midnight Pacific Time.',
    }
  }
  if (!error) return null
  if (/key|referer|referrer|accessNotConfigured|SERVICE_DISABLED/i.test(error.reason)) {
    return {
      title: 'Showing sample videos',
      text: 'Live YouTube data isn’t available right now.',
      hint: `Site owner: YouTube rejected the API key (${error.reason}). Check that YouTube Data API v3 is enabled and the key's restrictions allow this site.`,
    }
  }
  if (error.reason === 'network') {
    return { title: "Couldn't reach YouTube", text: 'Check your connection. Showing sample videos for now.' }
  }
  return { title: 'Showing sample videos', text: 'Live YouTube data isn’t available right now.', hint: `YouTube request failed: ${error.message}` }
}
