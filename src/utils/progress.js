import { useSyncExternalStore } from 'react'

// Watch progress lives in its own small store (separate from the main reducer) so the
// once-every-few-seconds updates from a playing video never re-render the whole app.
//   { [videoId]: { t: secondsWatched, d: duration, at: timestamp } }
const KEY = 'neotube:progress'
const MAX = 150
const subs = new Set()
let cache = null

function read() {
  if (cache) return cache
  try {
    cache = JSON.parse(localStorage.getItem(KEY) || '{}') || {}
  } catch {
    cache = {}
  }
  return cache
}
function write(next) {
  cache = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage full or blocked: progress just isn't remembered */
  }
  subs.forEach((f) => f())
}

export const MIN_SECONDS = 10 // ignore the first few seconds
export const DONE_AT = 0.95 // 95% watched counts as finished

export function saveProgress(id, t, d) {
  if (!id || !d || d < 30 || !Number.isFinite(t)) return
  const all = read()
  if (t < MIN_SECONDS) return
  if (t / d >= DONE_AT) return clearProgress(id)
  const prev = all[id]
  if (prev && Math.abs(prev.t - t) < 2) return
  const next = { ...all, [id]: { t: Math.floor(t), d: Math.floor(d), at: Date.now() } }
  const keys = Object.keys(next)
  if (keys.length > MAX) {
    keys.sort((a, b) => next[a].at - next[b].at).slice(0, keys.length - MAX).forEach((k) => delete next[k])
  }
  write(next)
}

export function clearProgress(id) {
  const all = read()
  if (!all[id]) return
  const next = { ...all }
  delete next[id]
  write(next)
}

export function getProgress(id) {
  return read()[id] || null
}

// ratio 0..1 for the progress bar
export function ratio(p) {
  return p && p.d ? Math.min(1, p.t / p.d) : 0
}

function subscribe(f) {
  subs.add(f)
  const onStorage = (e) => {
    if (e.key === KEY) {
      cache = null
      f()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    subs.delete(f)
    window.removeEventListener('storage', onStorage)
  }
}

export function useProgress(id) {
  return useSyncExternalStore(subscribe, () => read()[id] || null, () => null)
}
export function useAllProgress() {
  return useSyncExternalStore(subscribe, read, () => ({}))
}
