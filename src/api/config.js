// Hosting dashboards sometimes keep quotes or stray whitespace around pasted values.
const raw = (import.meta.env.VITE_YOUTUBE_API_KEY || '')
  .trim()
  .replace(/^["']+|["']+$/g, '')
  .trim()

export const API_KEY = raw
// Google API keys look like "AIza…" (39 chars).
//   missing   → variable not set when this build was made
//   malformed → set, but not shaped like a Google API key
//   ok        → usable
export const KEY_STATE = !raw ? 'missing' : /^AIza[\w-]{30,}$/.test(raw) ? 'ok' : 'malformed'
export const HAS_KEY = KEY_STATE === 'ok'
export const REGION = (import.meta.env.VITE_YOUTUBE_REGION || 'NG').trim().toUpperCase().slice(0, 2)
export const API_BASE = 'https://www.googleapis.com/youtube/v3'
export const DAILY_QUOTA = 10000
