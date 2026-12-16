import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronUp, MessageCircle, Share2, ThumbsDown, ThumbsUp, Volume2, VolumeX } from 'lucide-react'
import ApiNotice from '../components/ApiNotice'
import Art from '../components/Art'
import Avatar from '../components/Avatar'
import { getChannel, shorts as demoShorts } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchPersonalShorts, fetchShorts } from '../api/service'
import { useAsync, usePaged } from '../api/hooks'
import { buildProfile } from '../utils/interests'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { absoluteUrl, compact, copyText } from '../utils/format'
import { useDocumentTitle } from '../utils/hooks'

const ORIGIN = 'https://www.youtube-nocookie.com'
const MAX_AUTOLOAD = 80 // stop auto-loading more pages (each costs a 100-unit search)

// Only the Short on screen gets a live player; the others show their poster.
function ShortPlayer({ item, muted }) {
  const frame = useRef(null)
  const startMuted = useRef(muted).current
  const src = useMemo(() => {
    const p = new URLSearchParams({
      autoplay: '1',
      mute: startMuted ? '1' : '0',
      controls: '0',
      loop: '1',
      playlist: item.id, // required for loop=1 on a single video
      rel: '0',
      playsinline: '1',
      modestbranding: '1',
      iv_load_policy: '3',
      fs: '0',
      enablejsapi: '1',
      origin: window.location.origin,
    })
    return `${ORIGIN}/embed/${encodeURIComponent(item.id)}?${p}`
  }, [item.id, startMuted])

  // Toggle sound without reloading the player.
  useEffect(() => {
    frame.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: muted ? 'mute' : 'unMute', args: [] }),
      ORIGIN,
    )
  }, [muted])

  return (
    <iframe
      ref={frame}
      className="phone__frame"
      src={src}
      title={item.title}
      allow="autoplay; encrypted-media; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
    />
  )
}

function Short({ item, active, muted, onToggleMute, reason }) {
  const ch = getChannel(item.channel)
  const { state, dispatch } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const yt = !!item.yt
  const liked = state.liked.includes(item.id)
  const disliked = state.disliked.includes(item.id)
  const subbed = state.subs.includes(ch.id)
  const comments = yt ? item.commentCount : item.comments
  const count = (n, extra = 0, fallback) => (n == null ? fallback : compact(n + extra))

  return (
    <section className="short" data-id={item.id} aria-label={item.title}>
      <div className="phone">
        <div className="phone__speaker" aria-hidden="true" />
        <div className={`phone__screen ${yt ? 'phone__screen--yt' : ''}`}>
          {!yt ? (
            <Art seed={item.id} title={item.title} W={180} H={320} />
          ) : active ? (
            <ShortPlayer item={item} muted={muted} />
          ) : (
            item.thumb && <img className="phone__poster" src={item.thumb} alt="" loading="lazy" />
          )}
          <div className="phone__glass" aria-hidden="true" />
          <div className="phone__info">
            {yt && <p className="phone__title clamp-2">{item.title}</p>}
            {reason && <p className="phone__why clamp-1">Because you searched “{reason}”</p>}
            <div className="phone__row">
              <Link to={`/channel/${ch.id}`} className="phone__ch">
                <Avatar channel={ch} size={32} />
                <strong className="clamp-1">{ch.handle || ch.name}</strong>
              </Link>
              <button
                type="button"
                className={`keycap keycap--sm ${subbed ? 'keycap--green' : 'keycap--red'}`}
                aria-pressed={subbed}
                onClick={() => {
                  dispatch({ type: 'sub', id: ch.id })
                  toast(subbed ? `Unsubscribed from ${ch.name}` : `Subscribed to ${ch.name}`)
                }}
              >
                {subbed ? 'Subscribed' : 'Subscribe'}
              </button>
            </div>
          </div>
          <div className="phone__progress" aria-hidden="true">
            <span
              className={`${active ? 'is-running' : ''} ${yt ? 'is-loop' : ''}`}
              key={active ? 'on' : 'off'}
              style={yt && item.duration ? { animationDuration: `${item.duration}s` } : undefined}
            />
          </div>
        </div>
      </div>

      <div className="rail">
        <button type="button" className="rail__btn" aria-pressed={liked} aria-label="Like" onClick={() => dispatch({ type: 'like', id: item.id })}>
          <span className="keycap keycap--paper keycap--round keycap--icon"><ThumbsUp size={22} /></span>
          <small>{count(item.likes, liked ? 1 : 0, 'Like')}</small>
        </button>
        <button type="button" className="rail__btn" aria-pressed={disliked} aria-label="Dislike" onClick={() => dispatch({ type: 'dislike', id: item.id })}>
          <span className="keycap keycap--paper keycap--round keycap--icon"><ThumbsDown size={22} /></span>
          <small>Dislike</small>
        </button>
        <button
          type="button"
          className="rail__btn"
          aria-label="Comments"
          onClick={() => (yt ? nav(`/watch?v=${item.id}`) : toast('Comments on demo Shorts are not available'))}
        >
          <span className="keycap keycap--paper keycap--round keycap--icon"><MessageCircle size={22} /></span>
          <small>{count(comments, 0, 'Comments')}</small>
        </button>
        <button
          type="button"
          className="rail__btn"
          aria-label="Share"
          onClick={async () => {
            const url = yt ? `https://www.youtube.com/shorts/${item.id}` : absoluteUrl('/shorts')
            toast((await copyText(url)) ? 'Link copied to clipboard' : 'Could not copy the link')
          }}
        >
          <span className="keycap keycap--paper keycap--round keycap--icon"><Share2 size={22} /></span>
          <small>Share</small>
        </button>
        {yt && (
          <button type="button" className="rail__btn" aria-pressed={!muted} aria-label={muted ? 'Turn sound on' : 'Mute'} onClick={onToggleMute}>
            <span className="keycap keycap--paper keycap--round keycap--icon">{muted ? <VolumeX size={22} /> : <Volume2 size={22} />}</span>
            <small>{muted ? 'Sound off' : 'Sound on'}</small>
          </button>
        )}
      </div>
    </section>
  )
}

export default function Shorts() {
  useDocumentTitle('Shorts')
  const quota = useQuota()
  const apiReady = HAS_KEY && !quota.blocked
  const paged = usePaged((token) => fetchShorts(token), [apiReady], apiReady)
  const { state } = useStore()

  // Shorts follow your searches: the top topics are searched for Shorts and woven
  // into the feed (two of yours, then one general), without reordering later pages.
  const profile = useMemo(() => buildProfile({ searchLog: state.searchLog }), [state.searchLog])
  const topQueries = profile.topics.slice(0, 2).map((t) => t.q)
  const topKey = topQueries.join('|')
  const personal = useAsync(() => fetchPersonalShorts(topQueries), [topKey, apiReady], apiReady && profile.active)

  const live = apiReady && !paged.error && paged.videos.length > 0
  const why = useMemo(() => new Map(), [])
  const items = useMemo(() => {
    if (!live) return demoShorts
    const base = paged.videos
    const mine = []
    const seen = new Set()
    for (const { q, videos } of personal.data || []) {
      videos.forEach((v) => {
        if (seen.has(v.id)) return
        seen.add(v.id)
        why.set(v.id, q)
        mine.push(v)
      })
    }
    if (!mine.length) return base
    const head = base.slice(0, 12).filter((v) => !seen.has(v.id))
    const tail = base.slice(12).filter((v) => !seen.has(v.id))
    const out = []
    let i = 0
    let j = 0
    while (i < mine.length || j < head.length) {
      for (let k = 0; k < 2 && i < mine.length; k++) out.push(mine[i++])
      if (j < head.length) out.push(head[j++])
    }
    return [...out, ...tail]
  }, [live, paged.videos, personal.data, why])
  const waiting = apiReady && (paged.loading || (profile.active && personal.loading))

  const feedRef = useRef(null)
  const [index, setIndex] = useState(0)
  const [muted, setMuted] = useState(true) // browsers only allow muted autoplay until you tap

  // Start from the top whenever the source switches (demo ↔ live).
  useEffect(() => {
    setIndex(0)
    if (feedRef.current) feedRef.current.scrollTop = 0
  }, [live])

  // Track which Short is centred.
  useEffect(() => {
    const root = feedRef.current
    if (!root) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const i = [...root.querySelectorAll('.short')].indexOf(e.target)
            if (i >= 0) setIndex(i)
          }
        })
      },
      { root, threshold: 0.6 },
    )
    root.querySelectorAll('.short').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [items.length, live, waiting])

  // Fetch the next page as you near the end (capped to protect quota).
  useEffect(() => {
    if (live && index >= items.length - 3 && paged.next && items.length < MAX_AUTOLOAD) paged.loadMore()
  }, [index, items.length, live, paged.next, paged.loadMore])

  const go = (dir) => {
    const next = Math.max(0, Math.min(items.length - 1, index + dir))
    feedRef.current?.querySelectorAll('.short')[next]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowDown') (e.preventDefault(), go(1))
      if (e.key === 'ArrowUp') (e.preventDefault(), go(-1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  if (waiting) {
    return (
      <div className="shorts">
        <div className="shorts__wait" role="status">
          <div className="phone phone--wait skel" />
          <p className="comments__note">Loading Shorts…</p>
        </div>
      </div>
    )
  }

  return (
    <>
      {!live && <ApiNotice error={paged.error} />}
      {!live && apiReady && !paged.error && (
        <p className="comments__note">YouTube returned no Shorts right now, so these are demo Shorts.</p>
      )}
      <div className="shorts">
        <div className="shorts__feed" ref={feedRef}>
          {items.map((s, i) => (
            <Short key={s.id} item={s} active={i === index} muted={muted} reason={why.get(s.id)} onToggleMute={() => setMuted((m) => !m)} />
          ))}
        </div>
        <div className="shorts__nav">
          <button type="button" className="keycap keycap--black keycap--icon keycap--round" aria-label="Previous Short" disabled={index === 0} onClick={() => go(-1)}>
            <ChevronUp size={22} />
          </button>
          <button type="button" className="keycap keycap--black keycap--icon keycap--round" aria-label="Next Short" disabled={index === items.length - 1} onClick={() => go(1)}>
            <ChevronDown size={22} />
          </button>
        </div>
      </div>
    </>
  )
}
