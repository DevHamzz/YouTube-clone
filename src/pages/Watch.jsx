import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BellRing, Bookmark, Download, FileText, ListVideo, Share2, ThumbsDown, ThumbsUp, X, ArrowUp, ListPlus } from 'lucide-react'
import Player from '../components/Player'
import YouTubePlayer from '../components/YouTubePlayer'
import { useShare } from '../components/ShareDialog'
import SleepTimer from '../components/SleepTimer'
import { isLocalId, useLocalVideo } from '../utils/localVideos'
import { getProgress, ratio } from '../utils/progress'
import Comments from '../components/Comments'
import Avatar, { Verified } from '../components/Avatar'
import Switch from '../components/Switch'
import Thumbnail from '../components/Thumbnail'
import { useSaveDialog } from '../components/SaveToPlaylist'
import { playerBus } from '../player/bus'
import { chapterAt, parseChapters, parseTimestamps, toSeconds } from '../utils/chapters'
import VideoRow from '../components/VideoRow'
import EmptyState from '../components/EmptyState'
import { getChannel, getVideo, related } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchRelated } from '../api/service'
import { useAsync, useVideo } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { compact, downloadFile, formatDuration, subsLabel, timeAgo, viewsLabel } from '../utils/format'
import { useDocumentTitle } from '../utils/hooks'
import { useVideoSeo } from '../utils/seo'

const RICH = /(#[\p{L}\p{N}_]{2,}|(?:\d{1,2}:)?\d{1,2}:\d{2}\b)/gu
const stop = (e) => e.stopPropagation()

// Description text with clickable #hashtags (→ hashtag search) and timestamps (→ seek).
function Rich({ text, duration }) {
  return text.split(RICH).map((part, i) => {
    if (i % 2 === 0) return part
    if (part[0] === '#') {
      return (
        <Link key={i} className="desc__link" to={`/results?search_query=${encodeURIComponent(part)}`} onClick={stop}>
          {part}
        </Link>
      )
    }
    const t = toSeconds(part)
    if (duration && t > duration) return part
    return (
      <button key={i} type="button" className="desc__link desc__ts" onClick={(e) => (stop(e), playerBus.seek(t))}>
        {part}
      </button>
    )
  })
}

function Description({ video }) {
  const [open, setOpen] = useState(false)
  const tags = video.tags.map((t) => '#' + t.replace(/\s+/g, ''))
  return (
    <div
      className={`desc inset ${open ? 'is-open' : ''}`}
      role="button"
      tabIndex={0}
      aria-expanded={open}
      onClick={() => setOpen((o) => !o)}
      onKeyDown={(e) => e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen((o) => !o))}
    >
      <p className="desc__meta">
        {video.live ? `${compact(video.views)} watching now` : `${viewsLabel(video.views)}  ·  ${timeAgo(video.days)}`}
        <span className="desc__tags">
          {tags.map((t) => (
            <Link key={t} className="desc__link" to={`/results?search_query=${encodeURIComponent(t)}`} onClick={stop}>{t}</Link>
          ))}
        </span>
      </p>
      <p className="desc__text">{video.description ? <Rich text={video.description} duration={video.duration} /> : 'No description.'}</p>
      <span className="desc__more">{open ? 'Show less' : '…more'}</span>
    </div>
  )
}

// Chapters (from the description) with the current one highlighted, plus a transcript panel.
function Chapters({ video }) {
  const chapters = useMemo(() => parseChapters(video.description, video.duration), [video.description, video.duration])
  const stamps = useMemo(() => parseTimestamps(video.description), [video.description])
  const [now, setNow] = useState(0)
  const [showTx, setShowTx] = useState(false)

  useEffect(() => {
    if (!chapters.length && !showTx) return undefined
    const id = setInterval(() => setNow(playerBus.time()), 1000)
    return () => clearInterval(id)
  }, [chapters.length, showTx])

  const cur = chapters.length ? chapterAt(chapters, now) : -1
  const lines = chapters.length ? chapters : stamps

  return (
    <section className="chapters" aria-label="Chapters and transcript">
      {chapters.length > 0 && (
        <>
          <h2 className="chapters__title">Chapters</h2>
          <ol className="chapters__list">
            {chapters.map((c, i) => (
              <li key={c.t}>
                <button type="button" className={`chapter ${i === cur ? 'is-now' : ''}`} aria-current={i === cur ? 'true' : undefined} onClick={() => playerBus.seek(c.t)}>
                  <b>{formatDuration(c.t)}</b>
                  <span className="clamp-1">{c.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
      <button type="button" className="keycap keycap--paper keycap--sm" aria-expanded={showTx} onClick={() => setShowTx((o) => !o)}>
        <FileText size={16} /> {showTx ? 'Hide transcript' : 'Show transcript'}
      </button>
      {showTx && (
        <div className="transcript inset" role="region" aria-label="Transcript">
          {lines.length > 0 ? (
            <>
              <p className="transcript__note">Timestamped outline from the video description. {video.yt && 'Full captions are only available on YouTube.'}</p>
              <ul>
                {lines.map((c, i) => (
                  <li key={`${c.t}-${i}`}>
                    <button type="button" onClick={() => playerBus.seek(c.t)}>
                      <b>{formatDuration(c.t)}</b> <span>{c.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="transcript__note">
              The uploader didn’t add timestamps, and YouTube only gives captions to signed-in apps, so there’s no transcript to show here.
            </p>
          )}
          {video.yt && (
            <a className="keycap keycap--yellow keycap--sm" href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`} target="_blank" rel="noopener noreferrer">
              Open the full transcript on YouTube
            </a>
          )}
        </div>
      )}
    </section>
  )
}

// Keeps the player alive in place and, once the video scrolls out of view, floats it
// into a small corner window (same DOM node, so playback never restarts).
function MiniSlot({ title, videoId, children }) {
  const slot = useRef(null)
  const [mini, setMini] = useState(false)
  const [h, setH] = useState(0)
  const [closed, setClosed] = useState(false)

  useEffect(() => {
    const el = slot.current
    if (!el) return undefined
    const io = new IntersectionObserver(
      ([e]) => {
        const past = e.boundingClientRect.top < 0 && e.intersectionRatio < 0.15
        if (past) setH(el.offsetHeight || h)
        setMini(past)
      },
      { threshold: [0, 0.15, 1] },
    )
    io.observe(el)
    return () => io.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setClosed(false), [videoId]) // a new video gets a fresh mini player

  const floating = mini && !closed
  return (
    <div ref={slot} className="minislot" style={floating ? { height: h } : undefined}>
      <div className={`minislot__inner ${floating ? 'is-mini' : ''}`}>
        {floating && (
          <div className="minibar">
            <span className="clamp-1">{title}</span>
            <button type="button" className="icon-btn" aria-label="Back to video" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              <ArrowUp size={16} />
            </button>
            <button type="button" className="icon-btn" aria-label="Close mini player" onClick={() => (playerBus.pause(), setClosed(true))}>
              <X size={16} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

export default function Watch() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { state, dispatch } = useStore()
  const toast = useToast()
  const quota = useQuota()
  const [theater, setTheater] = useState(false)

  const { openSave } = useSaveDialog()
  const { openShare } = useShare()

  const id = params.get('v')
  const listId = params.get('list')
  const pl = listId ? (state.playlists || []).find((p) => p.id === listId) : null
  const plIdx = pl ? pl.videos.indexOf(id) : -1
  const inList = plIdx >= 0
  const nextId = inList ? pl.videos[plIdx + 1] : null
  const prevId = inList ? pl.videos[plIdx - 1] : null
  const goTo = (vid) => vid && nav(`/watch?v=${vid}${inList ? `&list=${listId}` : ''}`)
  // The queue plays after the current playlist (or instead of "Up next" when there's no playlist).
  const queueNext = (state.queue || []).find((q) => q !== id) || null
  const goNext = () => (nextId ? goTo(nextId) : queueNext ? nav(`/watch?v=${queueNext}`) : null)
  const remote = useVideo(id)
  const local = useLocalVideo(id)
  const { video, loading } = isLocalId(id) ? local : remote
  const ch = video ? getChannel(video.channel) : null
  // Where to start: an explicit ?t= link wins, otherwise pick up where you left off.
  const tParam = params.get('t')
  const startAt = useMemo(() => {
    const t = parseInt(tParam, 10)
    if (Number.isFinite(t) && t > 0) return t
    const p = id ? getProgress(id) : null
    return p && ratio(p) > 0 ? p.t : 0
  }, [id, tParam])
  useDocumentTitle(video?.title)
  useVideoSeo(video)

  useEffect(() => {
    if (!video) return
    dispatch({ type: 'watched', id: video.id })
    dispatch({ type: 'qRemove', id: video.id }) // playing a queued video takes it off the queue
    window.scrollTo({ top: 0 })
  }, [video?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // "Up next": YouTube videos get API suggestions; demo videos use the local catalogue.
  const apiRelated = !!video?.yt && HAS_KEY && !quota.blocked
  const relRemote = useAsync(() => fetchRelated(video), [video?.id], apiRelated)
  const rel = useMemo(() => {
    const list = video?.yt ? relRemote.data || [] : related(video)
    return list.filter((v) => !state.hidden.includes(v.id))
  }, [video, relRemote.data, state.hidden])

  if (loading) {
    return (
      <div className="watch">
        <div className="watch__primary">
          <div className="deck skel" style={{ aspectRatio: '16 / 9' }} aria-label="Loading video" />
        </div>
      </div>
    )
  }

  if (!video || !ch) {
    return (
      <EmptyState title="This video isn't available" text="It may have been removed, or the link is wrong.">
        <Link to="/" className="keycap keycap--red">Go home</Link>
      </EmptyState>
    )
  }

  const liked = state.liked.includes(video.id)
  const disliked = state.disliked.includes(video.id)
  const subbed = state.subs.includes(ch.id)
  const saved = state.watchLater.includes(video.id) || (state.playlists || []).some((p) => p.videos.includes(video.id))
  const likeCount = (video.likes ?? Math.round(video.views * 0.032)) + (liked ? 1 : 0)

  const share = () => openShare(video, { time: video.live ? 0 : playerBus.time() })

  const PlayerComponent = video.yt ? YouTubePlayer : Player
  const player = (
    <PlayerComponent
      key={video.id}
      video={video}
      theater={theater}
      onTheater={() => setTheater((t) => !t)}
      autoplay={state.prefs?.autostart !== false}
      start={startAt}
      onNext={goNext}
      onPrev={() => goTo(prevId)}
      onEnded={() => (nextId || queueNext ? goNext() : !inList && state.autoplay && rel[0] && nav(`/watch?v=${rel[0].id}`))}
    />
  )
  const slot = <MiniSlot title={video.title} videoId={video.id}>{player}</MiniSlot>

  return (
    <>
      {theater && <div className="theater">{slot}</div>}
      <div className="watch">
        <div className="watch__primary">
          {!theater && slot}

          <h1 className="watch__title">{video.title}</h1>

          <div className="watch__bar">
            <div className="owner">
              <Link to={`/channel/${ch.id}`}><Avatar channel={ch} size={48} /></Link>
              <div className="owner__text">
                <Link to={`/channel/${ch.id}`} className="owner__name">
                  {ch.name}
                  {ch.verified && <Verified />}
                </Link>
                <small>{subsLabel(ch, subbed ? 1 : 0)}</small>
              </div>
              <button
                type="button"
                className={`keycap ${subbed ? 'keycap--green' : 'keycap--red'}`}
                aria-pressed={subbed}
                onClick={() => {
                  dispatch({ type: 'sub', id: ch.id })
                  toast(subbed ? `Unsubscribed from ${ch.name}` : `Subscribed to ${ch.name}`)
                }}
              >
                {subbed ? (<><BellRing size={18} /> Subscribed</>) : 'Subscribe'}
              </button>
            </div>

            <div className="actions">
              <div className="seg" role="group" aria-label="Rate this video">
                <button
                  type="button"
                  className="keycap keycap--paper"
                  aria-pressed={liked}
                  aria-label={liked ? 'Remove like' : 'Like'}
                  onClick={() => dispatch({ type: 'like', id: video.id })}
                >
                  <ThumbsUp size={19} />
                  <span>{compact(likeCount)}</span>
                </button>
                <button
                  type="button"
                  className="keycap keycap--paper keycap--icon"
                  aria-pressed={disliked}
                  aria-label={disliked ? 'Remove dislike' : 'Dislike'}
                  onClick={() => dispatch({ type: 'dislike', id: video.id })}
                >
                  <ThumbsDown size={19} />
                </button>
              </div>

              {!video.local && (
                <button type="button" className="keycap keycap--paper" onClick={share}>
                  <Share2 size={18} /> <span>Share</span>
                </button>
              )}
              <button type="button" className="keycap keycap--paper" aria-pressed={saved} onClick={() => openSave(video)}>
                <Bookmark size={18} /> <span>{saved ? 'Saved' : 'Save'}</span>
              </button>
              <SleepTimer />
              <button
                type="button"
                className="keycap keycap--paper watch__dl"
                onClick={async () => {
                  if (video.yt) {
                    window.open(`https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`, '_blank', 'noopener')
                    toast('Opened on YouTube — it only allows offline saving in its own app (Premium).')
                    return
                  }
                  toast('Starting download…')
                  const name = video.filename || `${video.title.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'video'}.mp4`
                  toast((await downloadFile(video.src, name)) ? 'Saved to your downloads' : 'Could not download this video')
                }}
              >
                <Download size={18} /> <span>Download</span>
              </button>
            </div>
          </div>

          <Description video={video} />
          <Chapters key={video.id} video={video} />
          <Comments video={video} />
        </div>

        <aside className="watch__side" aria-label="Up next">
          {inList && (
            <div className="plpanel panel">
              <header>
                <Link to={`/playlist/${pl.id}`}><ListVideo size={18} /> <strong className="clamp-1">{pl.name}</strong></Link>
                <small>{plIdx + 1} / {pl.videos.length}</small>
              </header>
              <ol>
                {pl.videos.map(getVideo).filter(Boolean).map((v, i) => (
                  <li key={v.id} className={v.id === video.id ? 'is-current' : ''}>
                    <Link to={`/watch?v=${v.id}&list=${pl.id}`} aria-current={v.id === video.id ? 'true' : undefined}>
                      <span className="plpanel__n">{v.id === video.id ? '▶' : i + 1}</span>
                      <span className="plpanel__thumb vthumb"><Thumbnail video={v} /></span>
                      <span className="clamp-2">{v.title}</span>
                    </Link>
                  </li>
                ))}
              </ol>
              <footer>
                <button type="button" className="keycap keycap--paper keycap--sm" disabled={!prevId} onClick={() => goTo(prevId)}>Previous</button>
                <button type="button" className="keycap keycap--red keycap--sm" disabled={!nextId} onClick={() => goTo(nextId)}>Next</button>
              </footer>
            </div>
          )}
          {(state.queue || []).length > 0 && (
            <div className="plpanel panel qpanel">
              <header>
                <span className="qpanel__title"><ListPlus size={18} /> <strong>Queue</strong></span>
                <small>{state.queue.length}</small>
              </header>
              <ol>
                {state.queue.map(getVideo).filter(Boolean).map((v, i) => (
                  <li key={v.id}>
                    <Link to={`/watch?v=${v.id}`}>
                      <span className="plpanel__n">{i + 1}</span>
                      <span className="plpanel__thumb vthumb"><Thumbnail video={v} /></span>
                      <span className="clamp-2">{v.title}</span>
                    </Link>
                    <button type="button" className="icon-btn qpanel__rm" aria-label={`Remove ${v.title} from queue`} onClick={() => dispatch({ type: 'qRemove', id: v.id })}>
                      <X size={16} />
                    </button>
                  </li>
                ))}
              </ol>
              <footer>
                <button type="button" className="keycap keycap--paper keycap--sm" onClick={() => dispatch({ type: 'qClear' })}>Clear queue</button>
                <button type="button" className="keycap keycap--red keycap--sm" disabled={!queueNext} onClick={() => nav(`/watch?v=${queueNext}`)}>Play next</button>
              </footer>
            </div>
          )}
          <div className="upnext panel">
            <strong>Up next</strong>
            <label className="upnext__auto">
              <span>Autoplay</span>
              <Switch checked={state.autoplay} onChange={(v) => dispatch({ type: 'autoplay', value: v })} label="Autoplay" />
            </label>
          </div>
          <div className="watch__related">
            {apiRelated && relRemote.loading && <p className="comments__note">Finding videos…</p>}
            {apiRelated && relRemote.error && <p className="comments__note">Couldn't load suggestions right now.</p>}
            {rel.map((v) => <VideoRow key={v.id} video={v} />)}
          </div>
        </aside>
      </div>
    </>
  )
}
