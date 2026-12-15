// Two-level response cache: in-memory Map + localStorage (survives reloads).
// Entries are { t: savedAt, v: value }. Callers pass the TTL when reading.
const PREFIX = 'neotube:yt:c:'
const MAX_AGE = 2 * 24 * 3600 * 1000
const mem = new Map()

export function cacheGet(key, ttl) {
  let e = mem.get(key)
  if (!e) {
    try {
      const raw = localStorage.getItem(PREFIX + key)
      if (raw) {
        e = JSON.parse(raw)
        mem.set(key, e)
      }
    } catch {
      /* storage unavailable or corrupt entry */
    }
  }
  if (!e) return undefined
  return { value: e.v, fresh: Date.now() - e.t < ttl }
}

export function cacheSet(key, value) {
  const e = { t: Date.now(), v: value }
  mem.set(key, e)
  const k = PREFIX + key
  try {
    localStorage.setItem(k, JSON.stringify(e))
  } catch {
    prune(0.5)
    try {
      localStorage.setItem(k, JSON.stringify(e))
    } catch {
      /* give up — memory cache still works */
    }
  }
}

// Drop the oldest `fraction` of cached entries (used when storage is full).
function prune(fraction) {
  try {
    const entries = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k || !k.startsWith(PREFIX)) continue
      let t = 0
      try {
        t = JSON.parse(localStorage.getItem(k)).t
      } catch {
        /* corrupt → treat as oldest */
      }
      entries.push([k, t])
    }
    entries.sort((a, b) => a[1] - b[1])
    entries.slice(0, Math.ceil(entries.length * fraction)).forEach(([k]) => {
      localStorage.removeItem(k)
      mem.delete(k.slice(PREFIX.length))
    })
  } catch {
    /* ignore */
  }
}

// Remove entries older than any TTL we use, once per page load.
export function sweepCache() {
  try {
    const now = Date.now()
    const dead = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k || !k.startsWith(PREFIX)) continue
      try {
        if (now - JSON.parse(localStorage.getItem(k)).t > MAX_AGE) dead.push(k)
      } catch {
        dead.push(k)
      }
    }
    dead.forEach((k) => localStorage.removeItem(k))
  } catch {
    /* ignore */
  }
}

if (typeof window !== 'undefined') setTimeout(sweepCache, 3000)
