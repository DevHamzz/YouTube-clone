import { channels, channelMap } from './channels'
import { videos, videoMap } from './videos'
import { shorts } from './shorts'
import { hash } from '../utils/random'
import { regVideo, regChannel, regVideos, regChannels, regAllVideos, regAllChannels } from './registry'

export { channels, videos, shorts }

// Lookups cover both the built-in demo catalogue and anything fetched from YouTube.
export const getChannel = (id) => channelMap[id] || regChannel(id)
export const getVideo = (id) => videoMap[id] || regVideo(id)
export const isStaticVideo = (id) => !!videoMap[id]
export const isStaticChannel = (id) => !!channelMap[id]
export const registerVideos = regVideos
export const registerChannels = regChannels
export const channelVideos = (channelId) => videos.filter((v) => v.channel === channelId)

export const CHIPS = [
  'All',
  'Coding',
  'Korean dramas',
  'Chinese television dramas',
  'Martial Arts Movies',
  'Podcasts',
  'Nollywood',
  'News',
  'Mixes',
  'Music',
  'Film criticisms',
  'Live',
  'Dua',
  'Sketch Comedy',
  'Sheikh',
  'Recently Uploaded',
  'Watched',
  'New to you',
]

// A stable "shuffled" order for the home feed, so categories are mixed.
export const mixedVideos = [...videos].sort((a, b) => hash(a.id + 'mix') - hash(b.id + 'mix'))

// Related videos from the built-in catalogue (YouTube removed its related API).
export function related(video, limit = 24) {
  if (!video) return []
  return videos
    .filter((v) => v.id !== video.id)
    .map((v) => {
      let score = (hash(video.id + v.id) % 100) / 100
      v.tags.forEach((t) => {
        if (video.tags.includes(t)) score += 3
      })
      if (v.channel === video.channel) score += 4
      return { v, score }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.v)
}

// Local (free) search over the demo catalogue.
export function search(query) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return { videos: [], channels: [] }

  const needed = Math.max(1, Math.ceil(tokens.length / 2))

  const vs = videos
    .map((v) => {
      const ch = channelMap[v.channel]
      const title = v.title.toLowerCase()
      const chName = ch.name.toLowerCase()
      const tags = v.tags.join(' ').toLowerCase()
      const desc = v.description.toLowerCase()
      let matched = 0
      let score = 0
      tokens.forEach((t) => {
        let hit = false
        if (title.includes(t)) (score += 4), (hit = true)
        if (chName.includes(t)) (score += 3), (hit = true)
        if (tags.includes(t)) (score += 2), (hit = true)
        if (desc.includes(t)) (score += 1), (hit = true)
        if (hit) matched++
      })
      return { v, score, matched }
    })
    .filter((x) => x.matched >= needed)
    .sort((a, b) => b.score - a.score || b.v.views - a.v.views)
    .map((x) => x.v)

  const cs = channels.filter((c) => {
    const hay = (c.name + ' ' + c.handle).toLowerCase()
    return tokens.some((t) => hay.includes(t))
  })

  return { videos: vs, channels: cs }
}

// Type-ahead suggestions. Uses only what we already know locally (demo catalogue
// + anything fetched earlier), so typing never spends API quota.
export function suggest(query, limit = 7) {
  const t = query.trim().toLowerCase()
  if (!t) return []
  const set = new Set()
  const add = (s) => set.size < limit && s && s.toLowerCase().includes(t) && set.add(s)
  videos.forEach((v) => add(v.title))
  regAllVideos().forEach((v) => add(v.title))
  channels.forEach((c) => add(c.name))
  regAllChannels().forEach((c) => !c.placeholder && add(c.name))
  return [...set]
}
