import { yt, ApiError } from './client'
import { quota } from './quota'
import { getRegion } from './config'
import { toVideo, toChannel, toComment, decode } from './normalize'
import { getChannel, isStaticChannel, registerChannels, registerVideos } from '../data'

const MIN = 60 * 1000
const TTL = {
  feed: 30 * MIN,
  search: 60 * MIN,
  video: 60 * MIN,
  channel: 24 * 60 * MIN,
  uploads: 30 * MIN,
  comments: 15 * MIN,
}
const VIDEO_PARTS = 'snippet,contentDetails,statistics,liveStreamingDetails'

const unique = (arr) => [...new Set(arr.filter(Boolean))]
const chunk = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n))
export const uploadsId = (channelId) => 'UU' + channelId.slice(2)

// ───────── channels ─────────

// Fill in avatars/subscriber counts for channels we only know by id/name.
// Non-critical: failures leave the placeholder in place.
async function ensureChannels(ids) {
  const need = unique(ids).filter((id) => !isStaticChannel(id) && (!getChannel(id) || getChannel(id).placeholder))
  for (const group of chunk(need, 50)) {
    try {
      const data = await yt('channels', { part: 'snippet,statistics', id: group.join(',') }, { ttl: TTL.channel })
      registerChannels((data.items || []).map(toChannel))
    } catch {
      /* keep placeholders */
    }
  }
}

export async function fetchChannel(id) {
  const data = await yt(
    'channels',
    { part: 'snippet,statistics,brandingSettings', id },
    { ttl: TTL.channel },
  )
  const item = data.items?.[0]
  if (!item) return null
  const ch = toChannel(item)
  registerChannels([ch])
  return ch
}

// ───────── videos ─────────

async function hydrateVideos(ids) {
  const list = unique(ids)
  const found = new Map()
  for (const group of chunk(list, 50)) {
    const data = await yt('videos', { part: VIDEO_PARTS, id: group.join(',') }, { ttl: TTL.video })
    ;(data.items || []).map(toVideo).filter(Boolean).forEach((v) => found.set(v.id, v))
  }
  const vids = list.map((id) => found.get(id)).filter(Boolean)
  registerVideos(vids)
  await ensureChannels(vids.map((v) => v.channel))
  return vids
}

export async function fetchVideo(id) {
  return (await hydrateVideos([id]))[0] || null
}

// "Most popular" chart (1 unit), optionally for one category.
export async function fetchPopular({ categoryId, pageToken } = {}) {
  const data = await yt(
    'videos',
    {
      part: VIDEO_PARTS,
      chart: 'mostPopular',
      regionCode: getRegion(),
      maxResults: 24,
      videoCategoryId: categoryId,
      pageToken,
    },
    { ttl: TTL.feed },
  )
  const vids = (data.items || []).map(toVideo).filter(Boolean)
  registerVideos(vids)
  await ensureChannels(vids.map((v) => v.channel))
  return { videos: vids, channels: [], next: data.nextPageToken || null }
}

// ───────── search (100 units per call — cached for an hour) ─────────

export async function searchAll(q, { type = 'video,channel', eventType, order, videoDuration, publishedAfter, pageToken } = {}) {
  const data = await yt(
    'search',
    {
      part: 'snippet',
      q: q?.trim(),
      type,
      eventType,
      order,
      videoDuration,
      publishedAfter,
      regionCode: getRegion(),
      safeSearch: 'moderate',
      maxResults: 20,
      pageToken,
    },
    { ttl: TTL.search },
  )
  const items = data.items || []
  const videoIds = items.filter((i) => i.id?.videoId).map((i) => i.id.videoId)
  const channelIds = items.filter((i) => i.id?.channelId).map((i) => i.id.channelId)

  // Search results hold no stats/durations, so fetch them in one cheap call.
  // Any channel result missing from the registry gets a placeholder first.
  registerChannels(
    items
      .filter((i) => i.id?.channelId && !getChannel(i.id.channelId))
      .map((i) => ({
        id: i.id.channelId,
        name: decode(i.snippet?.title || ''),
        handle: '',
        subs: 0,
        subsHidden: true,
        verified: false,
        joined: '',
        about: i.snippet?.description || '',
        thumb: i.snippet?.thumbnails?.default?.url,
        color: '#12388F',
        yt: true,
        placeholder: true,
      })),
  )
  const [vids] = await Promise.all([hydrateVideos(videoIds), ensureChannels(channelIds)])
  const chs = channelIds.map((id) => getChannel(id)).filter(Boolean)
  return { videos: vids, channels: chs, next: data.nextPageToken || null }
}

// ───────── feeds ─────────

// A "source" describes where a feed comes from:
//   { kind: 'chart', categoryId?, q? }  → cheap chart (1 unit), q is the fallback search
//   { kind: 'search', q, eventType?, order? } → search (100 units)
export async function fetchSource(src = { kind: 'chart' }, pageToken) {
  if (src.kind === 'chart') {
    try {
      return await fetchPopular({ categoryId: src.categoryId, pageToken })
    } catch (e) {
      // Some regions don't offer every category chart; fall back to a search.
      if (!(src.q && e instanceof ApiError && e.status === 400)) throw e
    }
  }
  return searchAll(src.q || '', { type: 'video', eventType: src.eventType, order: src.order })
}

export const CHIP_SOURCES = {
  All: { kind: 'chart' },
  'New to you': { kind: 'chart' },
  Music: { kind: 'chart', categoryId: '10', q: 'music' },
  News: { kind: 'chart', categoryId: '25', q: 'news' },
  Live: { kind: 'search', q: '', eventType: 'live' },
  'Recently Uploaded': { kind: 'search', q: '', order: 'date' },
  Coding: { kind: 'search', q: 'programming tutorial' },
  'Korean dramas': { kind: 'search', q: 'korean drama english sub full episode' },
  'Chinese television dramas': { kind: 'search', q: 'chinese drama english sub full episode' },
  'Martial Arts Movies': { kind: 'search', q: 'martial arts movie full movie' },
  Podcasts: { kind: 'search', q: 'podcast full episode' },
  Nollywood: { kind: 'search', q: 'nollywood full movie' },
  Mixes: { kind: 'search', q: 'music mix' },
  'Film criticisms': { kind: 'search', q: 'film analysis video essay' },
  Dua: { kind: 'search', q: 'dua' },
  'Sketch Comedy': { kind: 'search', q: 'sketch comedy' },
  Sheikh: { kind: 'search', q: 'sheikh lecture' },
}
export const sourceForChip = (chip) => CHIP_SOURCES[chip] || { kind: 'search', q: chip }

// ───────── Shorts ─────────

// The Data API has no "Shorts" flag or feed. Shorts are videos of up to 3 minutes,
// so search "#shorts" restricted to short videos and keep only those lengths.
// Costs one search (100 units) per page; cached for an hour.
export async function fetchShorts(pageToken) {
  const r = await searchAll('#shorts', { type: 'video', videoDuration: 'short', pageToken })
  return { ...r, videos: r.videos.filter((v) => !v.live && v.duration > 0 && v.duration <= 180) }
}

// ───────── a channel's uploads (1 unit + 1 unit, much cheaper than search) ─────────

export async function fetchUploads(playlistId, pageToken) {
  const data = await yt(
    'playlistItems',
    { part: 'contentDetails', playlistId, maxResults: 24, pageToken },
    { ttl: TTL.uploads },
  )
  const ids = (data.items || []).map((i) => i.contentDetails?.videoId)
  const vids = await hydrateVideos(ids)
  return { videos: vids, channels: [], next: data.nextPageToken || null }
}

// A channel's most-viewed videos (search ordered by view count: 100 units, cached 1h,
// only fetched when someone picks "Popular" on a real channel).
export async function fetchChannelPopular(channelId, pageToken) {
  const data = await yt(
    'search',
    { part: 'snippet', channelId, type: 'video', order: 'viewCount', maxResults: 24, pageToken },
    { ttl: TTL.search },
  )
  const ids = (data.items || []).map((i) => i.id?.videoId)
  const vids = await hydrateVideos(ids)
  return { videos: vids, channels: [], next: data.nextPageToken || null }
}

// A channel's public playlists (1 unit).
export async function fetchChannelPlaylists(channelId, pageToken) {
  const data = await yt(
    'playlists',
    { part: 'snippet,contentDetails', channelId, maxResults: 24, pageToken },
    { ttl: TTL.channel },
  )
  const items = (data.items || []).map((p) => ({
    id: p.id,
    title: decode(p.snippet?.title || 'Playlist'),
    count: p.contentDetails?.itemCount || 0,
    thumb: p.snippet?.thumbnails?.medium?.url || p.snippet?.thumbnails?.default?.url || '',
  }))
  return { items, next: data.nextPageToken || null }
}

// YouTube retired the "related videos" API, so "Up next" blends the channel's
// latest uploads with the popular chart (both nearly free and shared with the home feed).
export async function fetchRelated(video) {
  const [uploads, popular] = await Promise.all([
    fetchUploads(uploadsId(video.channel)).catch(() => ({ videos: [] })),
    fetchPopular().catch(() => ({ videos: [] })),
  ])
  const out = []
  const seen = new Set([video.id])
  const a = uploads.videos
  const b = popular.videos
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    for (const v of [a[i], b[i]]) {
      if (v && !seen.has(v.id)) {
        seen.add(v.id)
        out.push(v)
      }
    }
  }
  if (!out.length) throw new ApiError('No suggestions available.', { reason: 'empty' })
  return out.slice(0, 24)
}

// ───────── comments (1 unit) ─────────

export async function fetchComments(videoId, order = 'relevance') {
  try {
    const data = await yt(
      'commentThreads',
      { part: 'snippet', videoId, maxResults: 20, order, textFormat: 'plainText' },
      { ttl: TTL.comments },
    )
    return { items: (data.items || []).map(toComment), disabled: false }
  } catch (e) {
    if (e instanceof ApiError && e.reason === 'commentsDisabled') return { items: [], disabled: true }
    throw e
  }
}

// ───────── personalised feed ─────────

// Spend at most this much of the daily quota on personalisation; past it the
// feed falls back to re-ranking the (nearly free) chart.
const PERSONAL_BUDGET = 6000

// Videos for the user's top search topics. One search per topic (100 units each,
// cached for an hour), so at most ~200 units per hour no matter how often Home reloads.
// Returns [{ q, videos }]. Never throws: personalisation is a bonus, not a dependency.
export async function fetchPersonalized(queries) {
  if (quota.get().used > PERSONAL_BUDGET || quota.isBlocked()) return []
  const out = []
  for (const q of queries.slice(0, 2)) {
    try {
      const { videos } = await searchAll(q, { type: 'video' })
      out.push({ q, videos })
    } catch {
      break
    }
  }
  return out
}

// Shorts about the user's top search topic (one 100-unit search, cached for an hour,
// under the same daily budget as the Home feed). Returns [{ q, videos }].
export async function fetchPersonalShorts(queries) {
  if (quota.get().used > PERSONAL_BUDGET || quota.isBlocked()) return []
  const out = []
  for (const q of queries.slice(0, 2)) {
    try {
      const r = await searchAll(`${q} #shorts`, { type: 'video', videoDuration: 'short' })
      out.push({ q, videos: r.videos.filter((v) => !v.live && v.duration > 0 && v.duration <= 180) })
    } catch {
      break
    }
  }
  return out
}

// ───────── upload notifications ─────────

const isYtChannel = (id) => /^UC[\w-]{22}$/.test(id || '')
export { isYtChannel }

// New uploads from subscribed YouTube channels in the last 14 days.
// Costs 1 unit per channel (its uploads playlist) + 1 for the video details, cached 30 min;
// skipped once the day's quota is mostly spent.
export async function fetchUploadNotifs(channelIds) {
  if (quota.isBlocked() || quota.get().used > 8000) return []
  const lists = await Promise.all(
    channelIds.filter(isYtChannel).slice(0, 15).map((cid) =>
      yt('playlistItems', { part: 'contentDetails', playlistId: uploadsId(cid), maxResults: 3 }, { ttl: TTL.uploads })
        .then((d) => d.items || [])
        .catch(() => []),
    ),
  )
  const cutoff = Date.now() - 14 * 86400000
  const ids = lists
    .flat()
    .filter((i) => Date.parse(i.contentDetails?.videoPublishedAt || 0) >= cutoff)
    .map((i) => i.contentDetails.videoId)
  if (!ids.length) return []
  const vids = await hydrateVideos([...new Set(ids)].slice(0, 40))
  return vids.sort((a, b) => a.days - b.days)
}
