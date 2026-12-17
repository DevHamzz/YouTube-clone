import { useCallback, useEffect, useState } from 'react'
import { registerChannels } from '../data'

// Videos the person uploads themselves. The files never leave the device: they are kept
// in the browser's IndexedDB, can be played in the NeuTube player, and downloaded back out.
const DB = 'neotube-files'
const STORE = 'videos'
export const LOCAL_PREFIX = 'local_'
export const MAX_BYTES = 1.5e9 // 1.5 GB per file
export const isLocalId = (id) => typeof id === 'string' && id.startsWith(LOCAL_PREFIX)

export const OWNER = {
  id: 'you',
  name: 'You',
  handle: '@you',
  subs: 0,
  subsHidden: true,
  color: '#12388F',
  verified: false,
  joined: '',
  about: 'Videos you uploaded. They are stored only in this browser.',
}
const ensureOwner = () => registerChannels([OWNER])

function open() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('Storage is not available in this browser.'))
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('Could not open storage.'))
  })
}
async function tx(mode, fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode)
    const out = fn(t.objectStore(STORE))
    t.oncomplete = () => (db.close(), resolve(out?.result))
    t.onerror = t.onabort = () => (db.close(), reject(t.error || new Error('Storage error.')))
  })
}

const listeners = new Set()
const changed = () => listeners.forEach((f) => f())

// Read duration and grab a thumbnail frame from the file itself.
function inspect(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.muted = true
    v.playsInline = true
    let done = false
    const finish = (r) => {
      if (done) return
      done = true
      URL.revokeObjectURL(url)
      resolve(r)
    }
    const timer = setTimeout(() => finish({ duration: 0, thumb: '' }), 8000)
    v.onerror = () => (clearTimeout(timer), finish(null)) // not a playable video
    v.onloadedmetadata = () => {
      v.currentTime = Math.min(1, (v.duration || 2) / 4)
    }
    v.onseeked = () => {
      clearTimeout(timer)
      let thumb = ''
      try {
        const c = document.createElement('canvas')
        c.width = 320
        c.height = 180
        c.getContext('2d').drawImage(v, 0, 0, 320, 180)
        thumb = c.toDataURL('image/jpeg', 0.7)
      } catch {
        /* thumbnail is optional */
      }
      finish({ duration: Math.round(v.duration) || 0, thumb })
    }
    v.src = url
  })
}

export async function addLocalVideo(file) {
  if (!file.type.startsWith('video/')) throw new Error('That file is not a video.')
  if (file.size > MAX_BYTES) throw new Error('That file is larger than 1.5 GB.')
  const meta = await inspect(file)
  if (!meta) throw new Error('This browser can’t play that video format. Try an MP4 or WebM.')
  const id = LOCAL_PREFIX + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  const rec = {
    id,
    title: file.name.replace(/\.[^.]+$/, '').slice(0, 100) || 'My video',
    filename: file.name,
    type: file.type,
    size: file.size,
    duration: meta.duration,
    thumb: meta.thumb,
    created: Date.now(),
    blob: file,
  }
  try {
    await tx('readwrite', (s) => s.put(rec))
  } catch {
    throw new Error('Not enough browser storage to keep this video.')
  }
  navigator.storage?.persist?.().catch(() => {})
  changed()
  return id
}

export const listLocalVideos = async () => {
  const all = (await tx('readonly', (s) => s.getAll())) || []
  return all.sort((a, b) => b.created - a.created)
}
export const getLocalRecord = (id) => tx('readonly', (s) => s.get(id))
export async function removeLocalVideo(id) {
  await tx('readwrite', (s) => s.delete(id))
  changed()
}
export async function renameLocalVideo(id, title) {
  const rec = await getLocalRecord(id)
  if (!rec) return
  await tx('readwrite', (s) => s.put({ ...rec, title: title.trim().slice(0, 100) || rec.title }))
  changed()
}

// A record shaped like the app's other videos. `src` is a temporary object URL.
export function toVideo(rec, src) {
  return {
    id: rec.id,
    title: rec.title,
    channel: OWNER.id,
    views: 0,
    days: Math.max(0, (Date.now() - rec.created) / 86400000),
    duration: rec.duration,
    tags: [],
    live: false,
    thumb: rec.thumb,
    src,
    local: true,
    filename: rec.filename,
    size: rec.size,
    description: 'Uploaded from this device. Only you can see it.',
  }
}

export function useLocalVideos() {
  const [s, setS] = useState({ items: [], loading: true, error: null })
  const load = useCallback(() => {
    ensureOwner()
    listLocalVideos()
      .then((items) => setS({ items, loading: false, error: null }))
      .catch((error) => setS({ items: [], loading: false, error }))
  }, [])
  useEffect(() => {
    load()
    listeners.add(load)
    return () => listeners.delete(load)
  }, [load])
  return s
}

// Resolve one local video (and keep its object URL alive while it is on screen).
export function useLocalVideo(id) {
  const [s, setS] = useState({ video: null, loading: isLocalId(id) })
  useEffect(() => {
    if (!isLocalId(id)) return setS({ video: null, loading: false })
    ensureOwner()
    let off = false
    let url = ''
    setS({ video: null, loading: true })
    getLocalRecord(id)
      .then((rec) => {
        if (off) return
        if (!rec) return setS({ video: null, loading: false })
        url = URL.createObjectURL(rec.blob)
        setS({ video: toVideo(rec, url), loading: false })
      })
      .catch(() => !off && setS({ video: null, loading: false }))
    return () => {
      off = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  return s
}

export const sizeLabel = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`)
