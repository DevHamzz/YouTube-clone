import { useCallback, useEffect, useRef, useState } from 'react'
import { HAS_KEY } from './config'
import { fetchVideo } from './service'
import { getVideo, isStaticVideo } from '../data'

const EMPTY = { videos: [], channels: [], next: null, loading: false, more: false, error: null }
const dedupe = (list) => {
  const seen = new Set()
  return list.filter((v) => !seen.has(v.id) && seen.add(v.id))
}

/**
 * Paged loader. `fetchPage(pageToken)` → { videos, channels?, next }.
 * Re-runs when `deps` change; stale responses from older runs are ignored.
 */
export function usePaged(fetchPage, deps, enabled = true) {
  const [s, setS] = useState({ ...EMPTY, loading: enabled })
  const gen = useRef(0)
  const stateRef = useRef(s)
  stateRef.current = s
  const fetchRef = useRef(fetchPage)
  fetchRef.current = fetchPage

  useEffect(() => {
    const id = ++gen.current
    if (!enabled) {
      setS(EMPTY)
      return undefined
    }
    setS({ ...EMPTY, loading: true })
    fetchRef
      .current(undefined)
      .then((r) => {
        if (gen.current === id)
          setS({ ...EMPTY, videos: dedupe(r.videos), channels: r.channels || [], next: r.next || null })
      })
      .catch((error) => {
        if (gen.current === id) setS({ ...EMPTY, error })
      })
    return () => {
      gen.current++
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  const loadMore = useCallback(async () => {
    const cur = stateRef.current
    if (!cur.next || cur.more || cur.loading) return
    const id = gen.current
    setS((p) => ({ ...p, more: true }))
    try {
      const r = await fetchRef.current(cur.next)
      if (gen.current === id)
        setS((p) => ({ ...p, videos: dedupe([...p.videos, ...r.videos]), next: r.next || null, more: false }))
    } catch {
      if (gen.current === id) setS((p) => ({ ...p, more: false, next: null }))
    }
  }, [])

  return { ...s, loadMore }
}

// Generic one-shot async loader with loading/error state.
export function useAsync(fn, deps, enabled = true) {
  const [s, setS] = useState({ data: null, loading: enabled, error: null })
  useEffect(() => {
    if (!enabled) {
      setS({ data: null, loading: false, error: null })
      return undefined
    }
    let off = false
    setS({ data: null, loading: true, error: null })
    fn()
      .then((data) => !off && setS({ data, loading: false, error: null }))
      .catch((error) => !off && setS({ data: null, loading: false, error }))
    return () => {
      off = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return s
}

const YT_ID = /^[\w-]{11}$/
export const canFetchVideo = (id) => HAS_KEY && !!id && !isStaticVideo(id) && YT_ID.test(id)

// Resolves a video by id from the demo catalogue, the registry, or the API.
export function useVideo(id) {
  const [s, setS] = useState(() => ({ video: getVideo(id) || null, loading: !getVideo(id) && canFetchVideo(id) }))
  useEffect(() => {
    const cached = getVideo(id) || null
    setS({ video: cached, loading: !cached && canFetchVideo(id) })
    if (!canFetchVideo(id)) return undefined
    let off = false
    fetchVideo(id)
      .then((v) => !off && setS({ video: v || cached, loading: false }))
      .catch(() => !off && setS({ video: cached, loading: false }))
    return () => {
      off = true
    }
  }, [id])
  return s
}
