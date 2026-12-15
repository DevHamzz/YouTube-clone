import { useSyncExternalStore } from 'react'
import { DAILY_QUOTA } from './config'

// Client-side estimate of today's YouTube Data API usage. Google's real quota is
// per Cloud project and resets at midnight Pacific Time, so we key the counter
// by the current Pacific date. Costs: search = 100 units, most others = 1.
const KEY = 'neotube:yt:quota'
const COSTS = { search: 100 }
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' })
const blank = () => ({ day: today(), used: 0, blocked: false })

function read() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    if (s && s.day === today()) return s
  } catch {
    /* ignore */
  }
  return blank()
}

let state = read()
const listeners = new Set()

function write(next) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn())
}

// Roll over to a fresh day without notifying (safe to call while rendering).
function current() {
  if (state.day !== today()) {
    state = blank()
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* ignore */
    }
  }
  return state
}

export const quota = {
  get: current,
  isBlocked: () => current().blocked,
  add(endpoint) {
    write({ ...current(), used: current().used + (COSTS[endpoint] ?? 1) })
  },
  // Google said "quota exceeded": stop calling the API until the day rolls over.
  block() {
    write({ ...current(), blocked: true, used: Math.max(current().used, DAILY_QUOTA) })
  },
  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}

export const useQuota = () => useSyncExternalStore(quota.subscribe, quota.get)
