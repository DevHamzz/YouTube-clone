// Interest profile + feed ranking.
//
// What it learns from (strongest first):
//   1. Search topics  – how OFTEN and how RECENTLY you search a phrase. Each search
//      counts 1, halving every 7 days, so a topic you search repeatedly this week
//      outranks one you searched once last month, and stale topics fade out.
//   2. Likes          – words in liked titles, and their channels.
//   3. Watch history  – words in recently watched titles (newest weigh most).
//   4. Subscriptions  – channels you follow get a steady boost.
//
// Everything is computed on the device from data already stored locally.
import { getChannel, getVideo } from '../data'

const DAY = 86400000
const HALF_LIFE_DAYS = 7
const MIN_TOPIC_SCORE = 0.35 // a lone search older than ~10 days stops counting

const STOP = new Set(
  'the a an and or of to in on for with from by at is are be this that it you your my me how what why vs video videos official full hd'.split(' '),
)

function stem(t) {
  return t.length > 3 && t.endsWith('s') && !/(ss|us|is)$/.test(t) && t !== 'news' ? t.slice(0, -1) : t
}

export function tokenize(text = '') {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !/^\d+$/.test(t) && !STOP.has(t))
    .map(stem)
}

// "Nollywood movies" and "movies nollywood" are the same topic.
export function topicKey(q = '') {
  const toks = [...new Set(tokenize(q))].sort()
  return toks.length ? toks.join(' ') : String(q).trim().toLowerCase()
}

const bump = (map, key, amount) => map.set(key, (map.get(key) || 0) + amount)

// Words from a title that say what a video is "about" (used for Not interested).
export function titleTopics(video) {
  return [...new Set(tokenize(video?.title || ''))].filter((t) => t.length >= 4).slice(0, 5)
}

export function buildProfile({ searchLog = [], history = [], liked = [], subs = [], muted = null }, now = Date.now()) {
  // 1. search topics (frequency × recency)
  const byKey = new Map()
  for (const { q, t } of searchLog) {
    const key = topicKey(q)
    if (!key) continue
    const ageDays = Math.max(0, (now - t) / DAY)
    const e = byKey.get(key) || { key, q, score: 0, count: 0, last: 0 }
    e.score += Math.pow(0.5, ageDays / HALF_LIFE_DAYS)
    e.count += 1
    if (t >= e.last) {
      e.last = t
      e.q = q
    }
    byKey.set(key, e)
  }
  const topics = [...byKey.values()]
    .filter((t) => t.score >= MIN_TOPIC_SCORE)
    .sort((a, b) => b.score - a.score || b.last - a.last)
    .map((t) => ({ ...t, tokenSet: new Set(tokenize(t.q)) }))

  // 2–4. softer signals
  const taste = new Map() // word → weight
  const channelW = new Map() // channel id → weight
  history.slice(0, 25).forEach((id, i) => {
    const v = getVideo(id)
    if (!v) return
    const w = Math.pow(0.9, i)
    new Set(tokenize(v.title)).forEach((tok) => bump(taste, tok, 0.25 * w))
    bump(channelW, v.channel, 0.2 * w)
  })
  liked.slice(0, 25).forEach((id, i) => {
    const v = getVideo(id)
    if (!v) return
    const w = Math.pow(0.9, i)
    new Set(tokenize(v.title)).forEach((tok) => bump(taste, tok, 0.6 * w))
    bump(channelW, v.channel, 0.4 * w)
  })
  subs.forEach((id) => bump(channelW, id, 1.2))

  const mutedCh = muted?.channels || {}
  const mutedTok = muted?.topics || {}
  const hasMuted = Object.keys(mutedCh).length + Object.keys(mutedTok).length > 0
  return { topics, taste, channelW, watched: new Set(history), active: topics.length > 0, mutedCh, mutedTok, hasMuted }
}

// How strongly "Not interested" pushes a video down (0 = not at all).
export function mutePenalty(v, p) {
  if (!p.hasMuted) return 0
  let pen = (p.mutedCh[v.channel] || 0) * 2.5
  const toks = new Set(tokenize(v.title))
  let t = 0
  toks.forEach((tok) => {
    if (p.mutedTok[tok]) t += p.mutedTok[tok] * 0.7
  })
  return pen + Math.min(t, 3)
}

export function scoreVideo(v, p) {
  const ch = getChannel(v.channel)
  const toks = new Set(tokenize(`${v.title} ${v.channelTitle || ch?.name || ''} ${(v.tags || []).join(' ')}`))

  let match = 0
  let best = 0
  let why = null
  for (const t of p.topics.slice(0, 5)) {
    if (!t.tokenSet.size) continue
    let hit = 0
    t.tokenSet.forEach((tok) => toks.has(tok) && hit++)
    if (!hit) continue
    const coverage = hit / t.tokenSet.size
    const s = t.score * coverage
    match += s
    // Only label a video "because you searched X" when it covers most of X's words.
    if (coverage >= 0.6 && s > best) {
      best = s
      why = t.q
    }
  }

  let taste = 0
  toks.forEach((tok) => {
    const w = p.taste.get(tok)
    if (w) taste += Math.min(w, 1.5)
  })

  const channel = p.channelW.get(v.channel) || 0
  const fresh = 1 / (1 + (v.days || 0) / 30)
  const pop = Math.log10(1 + (v.views || 0)) / 10
  const score = match * 3 + taste * 0.4 + channel * 0.8 + fresh * 0.6 + pop * 0.5 - (p.watched.has(v.id) ? 1.5 : 0) - mutePenalty(v, p) * 2
  return { score, why }
}

// Don't show the same channel three times in a row.
function spread(items) {
  const out = []
  const pool = [...items]
  while (pool.length) {
    const a = out[out.length - 1]?.v.channel
    const b = out[out.length - 2]?.v.channel
    let i = pool.findIndex((x) => x.v.channel !== a && x.v.channel !== b)
    if (i < 0) i = 0
    out.push(pool.splice(i, 1)[0])
  }
  return out
}

/**
 * Re-rank `videos` for this profile.
 * `personal` maps video id → topic for videos fetched specifically for a topic
 * (they get a boost). Returns { list, why } where `why` maps id → topic phrase.
 * With no active profile the original order is returned untouched.
 */
export function rankFeed(videos, p, { personal = new Map() } = {}) {
  const why = new Map()
  if (!p.active) {
    if (!p.hasMuted) return { list: videos, why }
    // No search history yet: keep the original order, but sink what you said no to.
    const pen = new Map(videos.map((v) => [v.id, mutePenalty(v, p)]))
    const rank = (v) => (pen.get(v.id) > 0.5 ? pen.get(v.id) : 0)
    return { list: [...videos].sort((x, y) => rank(x) - rank(y)), why }
  }

  const scored = videos.map((v) => {
    const s = scoreVideo(v, p)
    const q = personal.get(v.id)
    const reason = q || s.why
    if (reason) why.set(v.id, reason)
    return { v, score: s.score + (q ? 2.5 : 0), tuned: !!reason }
  })
  const byScore = (a, b) => b.score - a.score
  const tuned = scored.filter((x) => x.tuned).sort(byScore)
  const rest = scored.filter((x) => !x.tuned).sort(byScore)

  // Two tuned picks, then one general pick — so the feed leans toward your
  // interests without turning into a bubble.
  const mixed = []
  let i = 0
  let j = 0
  while (i < tuned.length || j < rest.length) {
    for (let k = 0; k < 2 && i < tuned.length; k++) mixed.push(tuned[i++])
    if (j < rest.length) mixed.push(rest[j++])
    if (i >= tuned.length) while (j < rest.length) mixed.push(rest[j++])
    if (j >= rest.length) while (i < tuned.length) mixed.push(tuned[i++])
  }
  return { list: spread(mixed).map((x) => x.v), why }
}
