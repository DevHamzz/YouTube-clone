export function compact(n) {
  const x = Math.abs(n)
  const fmt = (v, d) => v.toFixed(d).replace(/\.0$/, '')
  if (x >= 1e9) return fmt(n / 1e9, x >= 1e10 ? 0 : 1) + 'B'
  if (x >= 1e6) return fmt(n / 1e6, x >= 1e7 ? 0 : 1) + 'M'
  if (x >= 1e3) return fmt(n / 1e3, x >= 1e4 ? 0 : 1) + 'K'
  return String(n)
}

export const viewsLabel = (n) => `${compact(n)} view${n === 1 ? '' : 's'}`

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'} ago`

// `days` can be fractional (0.2 days = ~5 hours).
export function timeAgo(days) {
  if (days < 1) return plural(Math.max(1, Math.round(days * 24)), 'hour')
  if (days < 7) return plural(Math.round(days), 'day')
  if (days < 30) return plural(Math.round(days / 7), 'week')
  if (days < 365) return plural(Math.round(days / 30), 'month')
  return plural(Math.round(days / 365), 'year')
}

const pad = (n) => String(n).padStart(2, '0')

export function formatDuration(sec) {
  sec = Math.max(0, Math.floor(sec || 0))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export function joinedLabel(year) {
  return `Joined ${year}`
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}

export function absoluteUrl(path) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
  return `${window.location.origin}${base}${path}`
}

export const subsLabel = (ch, extra = 0) =>
  ch?.subsHidden ? 'Subscribers hidden' : `${compact((ch?.subs || 0) + extra)} subscribers`

// Short plain-text teaser from a video's description.
export function blurb(video) {
  const parts = (video?.description || '')
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  const text = video?.yt ? parts[0] : parts[1] || parts[0]
  return (text || '').slice(0, 240)
}

// Save a file the app is allowed to hand out (our own demo clips) to the user's device.
// Fetches it as a blob so the browser saves it instead of navigating away.
export async function downloadFile(url, name) {
  const save = (href) => {
    const a = document.createElement('a')
    a.href = href
    a.download = name
    document.body.append(a)
    a.click()
    a.remove()
  }
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    const href = URL.createObjectURL(await res.blob())
    save(href)
    setTimeout(() => URL.revokeObjectURL(href), 10000)
    return true
  } catch {
    // The host may block cross-site fetches; fall back to a direct link.
    try {
      save(url)
      return true
    } catch {
      return false
    }
  }
}
