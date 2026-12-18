import { useSyncExternalStore } from 'react'

// Watch-time statistics, kept on this device only.
//   { days: { 'YYYY-MM-DD': seconds }, channels: { [channelId]: seconds }, total: seconds }
const KEY = 'neotube:activity'
const subs = new Set()
let cache = null

function read() {
  if (cache) return cache
  try {
    cache = JSON.parse(localStorage.getItem(KEY) || 'null') || { days: {}, channels: {}, total: 0 }
  } catch {
    cache = { days: {}, channels: {}, total: 0 }
  }
  return cache
}
export const dayKey = (d = new Date()) => {
  const z = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}

export function addWatch(channel, seconds) {
  if (!(seconds > 0) || seconds > 30) return
  const a = read()
  const k = dayKey()
  const days = { ...a.days, [k]: (a.days[k] || 0) + seconds }
  // keep roughly the last 120 days
  const keys = Object.keys(days).sort()
  keys.slice(0, Math.max(0, keys.length - 120)).forEach((x) => delete days[x])
  const channels = channel ? { ...a.channels, [channel]: (a.channels[channel] || 0) + seconds } : a.channels
  cache = { days, channels, total: (a.total || 0) + seconds }
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    /* ignore */
  }
  subs.forEach((f) => f())
}

export function clearActivity() {
  cache = { days: {}, channels: {}, total: 0 }
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
  subs.forEach((f) => f())
}

const subscribe = (f) => (subs.add(f), () => subs.delete(f))
export const useActivity = () => useSyncExternalStore(subscribe, read, () => ({ days: {}, channels: {}, total: 0 }))
