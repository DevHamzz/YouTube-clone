const raw = (import.meta.env.VITE_YOUTUBE_API_KEY || '').trim()

export const API_KEY = raw
// Google API keys look like "AIza…" (39 chars). Anything else counts as "no key".
export const HAS_KEY = /^AIza[\w-]{30,}$/.test(raw)
export const REGION = (import.meta.env.VITE_YOUTUBE_REGION || 'NG').trim().toUpperCase().slice(0, 2)
export const API_BASE = 'https://www.googleapis.com/youtube/v3'
export const DAILY_QUOTA = 10000
