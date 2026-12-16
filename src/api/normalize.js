import { hash } from '../utils/random'

const COLORS = ['#B3171F', '#E3A400', '#12388F', '#0F5A3A', '#1B1B24']

// Search results can contain HTML entities (&amp; &#39;). Decode safely.
export function decode(s = '') {
  if (!s || !s.includes('&')) return s
  const t = document.createElement('textarea')
  t.innerHTML = s
  return t.value
}

// ISO 8601 duration ("PT1H2M3S") → seconds.
export function parseDuration(iso = '') {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso)
  if (!m) return 0
  const n = (x) => parseInt(x || '0', 10)
  return n(m[1]) * 86400 + n(m[2]) * 3600 + n(m[3]) * 60 + n(m[4])
}

function pickThumb(th = {}) {
  return (th.maxres || th.standard || th.high || th.medium || th.default || {}).url
}

// videos.list item → app video
export function toVideo(item) {
  const s = item.snippet
  if (!s) return null
  const st = item.statistics || {}
  const ls = item.liveStreamingDetails || {}
  const live = s.liveBroadcastContent === 'live'
  const published = Date.parse(s.publishedAt)
  return {
    id: item.id,
    yt: true,
    title: s.title || 'Untitled',
    channel: s.channelId,
    channelTitle: s.channelTitle || '',
    views: live ? Number(ls.concurrentViewers) || 0 : Number(st.viewCount) || 0,
    likes: st.likeCount != null ? Number(st.likeCount) : null,
    commentCount: st.commentCount != null ? Number(st.commentCount) : null,
    days: Number.isFinite(published) ? Math.max(0, (Date.now() - published) / 86400000) : 0,
    duration: parseDuration(item.contentDetails?.duration),
    tags: (s.tags || []).slice(0, 3),
    live,
    thumb: pickThumb(s.thumbnails),
    description: (s.description || '').slice(0, 5000),
  }
}

// channels.list item → app channel
export function toChannel(item) {
  const s = item.snippet || {}
  const st = item.statistics || {}
  const banner = item.brandingSettings?.image?.bannerExternalUrl
  const handle = s.customUrl ? (s.customUrl.startsWith('@') ? s.customUrl : '@' + s.customUrl) : ''
  return {
    id: item.id,
    yt: true,
    name: decode(s.title || 'YouTube channel'),
    handle,
    subs: Number(st.subscriberCount) || 0,
    subsHidden: !!st.hiddenSubscriberCount,
    verified: false, // the API does not expose verification
    joined: s.publishedAt ? new Date(s.publishedAt).getFullYear() : '',
    about: s.description || '',
    thumb: (s.thumbnails?.medium || s.thumbnails?.default || {}).url,
    banner: banner ? `${banner}=w1280` : undefined,
    viewCount: Number(st.viewCount) || 0,
    videoCount: Number(st.videoCount) || 0,
    color: COLORS[hash(String(item.id)) % COLORS.length],
  }
}

// commentThreads.list item → comment
export function toComment(item) {
  const c = item.snippet?.topLevelComment?.snippet || {}
  const published = Date.parse(c.publishedAt)
  return {
    id: item.id,
    remote: true,
    user: c.authorDisplayName || '@unknown',
    avatar: c.authorProfileImageUrl,
    text: c.textDisplay || c.textOriginal || '',
    likes: Number(c.likeCount) || 0,
    ago: Number.isFinite(published) ? Math.max(0, (Date.now() - published) / 86400000) : 0,
  }
}
