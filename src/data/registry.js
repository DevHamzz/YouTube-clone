import { hash } from '../utils/random'

// Runtime store for videos/channels that came from the YouTube API. It lets the
// rest of the app look things up by id (history, likes, subscriptions…) exactly
// like the built-in catalogue, and persists to localStorage across reloads.
const VK = 'neotube:yt:videos'
const CK = 'neotube:yt:channels'
const COLORS = ['#B3171F', '#E3A400', '#12388F', '#0F5A3A', '#1B1B24']

const videos = new Map()
const channels = new Map()

export function placeholderChannel(id, name) {
  return {
    id,
    name: name || 'YouTube channel',
    handle: '',
    subs: 0,
    subsHidden: true,
    color: COLORS[hash(String(id)) % COLORS.length],
    verified: false,
    joined: '',
    about: '',
    yt: true,
    placeholder: true,
  }
}

function load() {
  try {
    JSON.parse(localStorage.getItem(CK) || '[]').forEach((c) => channels.set(c.id, c))
  } catch {
    /* ignore */
  }
  try {
    JSON.parse(localStorage.getItem(VK) || '[]').forEach((v) => {
      videos.set(v.id, v)
      if (!channels.has(v.channel)) channels.set(v.channel, placeholderChannel(v.channel, v.channelTitle))
    })
  } catch {
    /* ignore */
  }
}
load()

const slim = (v) => (v.description && v.description.length > 800 ? { ...v, description: v.description.slice(0, 800) } : v)

function persist() {
  timer = null
  try {
    localStorage.setItem(VK, JSON.stringify([...videos.values()].slice(-400).map(slim)))
    localStorage.setItem(CK, JSON.stringify([...channels.values()].slice(-300)))
  } catch {
    /* storage full — in-memory copy is still fine */
  }
}

let timer = null
const schedule = () => {
  if (!timer) timer = setTimeout(persist, 500)
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', persist)

export function regVideos(list) {
  list.forEach((v) => {
    videos.delete(v.id) // re-insert → most recently used goes last
    videos.set(v.id, v)
    if (!channels.has(v.channel)) channels.set(v.channel, placeholderChannel(v.channel, v.channelTitle))
  })
  schedule()
}

export function regChannels(list) {
  list.forEach((c) => {
    channels.delete(c.id)
    channels.set(c.id, c)
  })
  schedule()
}

export const regVideo = (id) => videos.get(id)
export const regChannel = (id) => channels.get(id)
export const regAllVideos = () => [...videos.values()]
export const regAllChannels = () => [...channels.values()]
