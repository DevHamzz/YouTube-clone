import { createContext, useContext, useEffect, useMemo, useReducer } from 'react'

import { topicKey } from '../utils/interests'
import { isStaticChannel } from '../data'

const KEY = 'neotube:v1'

const DEFAULTS = {
  theme: 'light',
  collapsed: false,
  autoplay: true,
  subs: [], // new visitors start with no subscriptions
  liked: [],
  disliked: [],
  watchLater: [],
  history: [],
  hidden: [],
  searches: [],
  queue: [], // video ids queued to play next, in order
  playlists: [], // [{ id, name, videos: [videoId], created }]
  searchLog: [], // [{ q, t }] every submitted search, newest first (feeds the interest profile)
  comments: {},
  replies: {},
  commentLikes: {},
  readNotifs: [],
  subsV2: true,
  prefs: { speed: 1, captions: false, autostart: true }, // playback settings
  muted: { channels: {}, topics: {} }, // "Not interested" teaching: id/key → weight (0..1)
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULTS
    const saved = JSON.parse(raw)
    // Older builds pre-filled five demo channels. One-time clean-up: drop built-in demo
    // channels from saved subscriptions (real YouTube channels are kept).
    if (!saved.subsV2) {
      saved.subs = (saved.subs || []).filter((id) => !isStaticChannel(id))
      saved.subsV2 = true
    }
    return { ...DEFAULTS, ...saved }
  } catch {
    return DEFAULTS
  }
}

const flip = (arr, id) => (arr.includes(id) ? arr.filter((x) => x !== id) : [id, ...arr])

function reducer(s, a) {
  switch (a.type) {
    case 'theme':
      return { ...s, theme: s.theme === 'light' ? 'night' : 'light' }
    case 'collapsed':
      return { ...s, collapsed: !s.collapsed }
    case 'autoplay':
      return { ...s, autoplay: a.value ?? !s.autoplay }
    case 'sub':
      return {
        ...s,
        subs: s.subs.includes(a.id) ? s.subs.filter((x) => x !== a.id) : [...s.subs, a.id],
      }
    case 'like':
      return { ...s, liked: flip(s.liked, a.id), disliked: s.disliked.filter((x) => x !== a.id) }
    case 'dislike':
      return { ...s, disliked: flip(s.disliked, a.id), liked: s.liked.filter((x) => x !== a.id) }
    case 'later':
      return { ...s, watchLater: flip(s.watchLater, a.id) }
    case 'watched':
      return { ...s, history: [a.id, ...s.history.filter((x) => x !== a.id)].slice(0, 200) }
    case 'unwatch':
      return { ...s, history: s.history.filter((x) => x !== a.id) }
    case 'clearHistory':
      return { ...s, history: [] }
    case 'pref':
      return { ...s, prefs: { ...DEFAULTS.prefs, ...(s.prefs || {}), [a.key]: a.value } }
    case 'notInterested': {
      // Hide the video, and push down its channel and topic so the feed shifts away from them.
      const m = s.muted || { channels: {}, topics: {} }
      const bump = (o, k) => (k ? { ...o, [k]: Math.min(3, (o[k] || 0) + 1) } : o)
      return {
        ...s,
        hidden: s.hidden.includes(a.id) ? s.hidden : [...s.hidden, a.id],
        muted: { channels: bump(m.channels, a.channel), topics: (a.tokens || []).reduce((o, k) => bump(o, k), m.topics) },
      }
    }
    case 'unmute': {
      const m = s.muted || { channels: {}, topics: {} }
      const drop = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== a.key))
      return { ...s, muted: { channels: drop(m.channels), topics: drop(m.topics) } }
    }
    case 'resetMuted':
      return { ...s, muted: { channels: {}, topics: {} } }
    case 'hide':
      return s.hidden.includes(a.id) ? s : { ...s, hidden: [...s.hidden, a.id] }
    case 'search':
      return {
        ...s,
        searches: [a.q, ...s.searches.filter((x) => x.toLowerCase() !== a.q.toLowerCase())].slice(0, 8),
        searchLog: [{ q: a.q, t: a.t || Date.now() }, ...(s.searchLog || [])].slice(0, 200),
      }
    case 'removeSearch':
      // Only the visible recent-search list changes; the interest log behind the feed is kept.
      return { ...s, searches: s.searches.filter((x) => x !== a.q) }
    case 'clearSearches':
      return { ...s, searches: [] }
    case 'forgetTopic': // drop every logged search that belongs to a topic
      return { ...s, searchLog: (s.searchLog || []).filter((x) => topicKey(x.q) !== a.key) }
    case 'plCreate': {
      const name = String(a.name || '').trim().slice(0, 60)
      if (!name) return s
      return {
        ...s,
        playlists: [...(s.playlists || []), { id: a.id, name, videos: a.video ? [a.video] : [], created: Date.now() }],
      }
    }
    case 'plRename': {
      const name = String(a.name || '').trim().slice(0, 60)
      return name ? { ...s, playlists: s.playlists.map((p) => (p.id === a.id ? { ...p, name } : p)) } : s
    }
    case 'plDelete':
      return { ...s, playlists: s.playlists.filter((p) => p.id !== a.id) }
    case 'plToggle':
      return {
        ...s,
        playlists: s.playlists.map((p) =>
          p.id !== a.id ? p : { ...p, videos: p.videos.includes(a.video) ? p.videos.filter((x) => x !== a.video) : [...p.videos, a.video] },
        ),
      }
    case 'plMove':
      return {
        ...s,
        playlists: s.playlists.map((p) => {
          if (p.id !== a.id) return p
          const i = p.videos.indexOf(a.video)
          const j = i + a.dir
          if (i < 0 || j < 0 || j >= p.videos.length) return p
          const v = [...p.videos]
          ;[v[i], v[j]] = [v[j], v[i]]
          return { ...p, videos: v }
        }),
      }
    case 'comment':
      return {
        ...s,
        comments: { ...s.comments, [a.videoId]: [a.comment, ...(s.comments[a.videoId] || [])] },
      }
    case 'reply':
      return {
        ...s,
        replies: { ...s.replies, [a.parentId]: [...(s.replies[a.parentId] || []), a.reply] },
      }
    case 'commentLike':
      return { ...s, commentLikes: { ...s.commentLikes, [a.id]: !s.commentLikes[a.id] } }
    case 'qAdd': {
      const q = (s.queue || []).filter((x) => x !== a.id)
      return { ...s, queue: a.next ? [a.id, ...q] : [...q, a.id] }
    }
    case 'qRemove':
      return (s.queue || []).includes(a.id) ? { ...s, queue: s.queue.filter((x) => x !== a.id) } : s
    case 'qClear':
      return { ...s, queue: [] }
    case 'readNotif':
      return s.readNotifs.includes(a.id) ? s : { ...s, readNotifs: [...s.readNotifs, a.id].slice(-300) }
    case 'readAllNotifs':
      return { ...s, readNotifs: a.ids }
    default:
      return s
  }
}

const Ctx = createContext(null)

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme)
  }, [state.theme])

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* storage unavailable — ignore */
    }
  }, [state])

  const value = useMemo(() => ({ state, dispatch }), [state])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)
