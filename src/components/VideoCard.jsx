import { Link } from 'react-router-dom'
import { Clock, EyeOff, Share2, ListPlus, ListVideo, Sparkles } from 'lucide-react'
import { useSaveDialog } from './SaveToPlaylist'
import { useEffect, useRef, useState } from 'react'
import Thumbnail from './Thumbnail'
import Avatar, { Verified } from './Avatar'
import MenuButton from './MenuButton'
import { getChannel } from '../data'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { absoluteUrl, compact, copyText, formatDuration, timeAgo, viewsLabel } from '../utils/format'

export function useVideoMenu(video) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const saved = state.watchLater.includes(video.id)
  const { openSave } = useSaveDialog()
  const queued = state.queue?.includes(video.id)
  return [
    {
      icon: <Clock size={18} />,
      label: saved ? 'Remove from Watch later' : 'Save to Watch later',
      onClick: () => {
        dispatch({ type: 'later', id: video.id })
        toast(saved ? 'Removed from Watch later' : 'Saved to Watch later')
      },
    },
    { icon: <ListVideo size={18} />, label: 'Save to playlist', onClick: () => openSave(video) },
    {
      icon: <ListPlus size={18} />,
      label: queued ? 'Remove from queue' : 'Add to queue',
      onClick: () => {
        if (queued) {
          dispatch({ type: 'qRemove', id: video.id })
          toast('Removed from queue')
        } else {
          dispatch({ type: 'qAdd', id: video.id })
          toast(`Added to queue (${(state.queue?.length || 0) + 1})`)
        }
      },
    },
    {
      icon: <ListPlus size={18} />,
      label: 'Play next',
      onClick: () => {
        dispatch({ type: 'qAdd', id: video.id, next: true })
        toast('Will play next')
      },
    },
    {
      icon: <Share2 size={18} />,
      label: 'Share',
      onClick: async () => {
        const ok = await copyText(absoluteUrl(`/watch?v=${video.id}`))
        toast(ok ? 'Link copied to clipboard' : 'Could not copy the link')
      },
    },
    { divider: true },
    {
      icon: <EyeOff size={18} />,
      label: 'Not interested',
      onClick: () => {
        dispatch({ type: 'hide', id: video.id })
        toast("Got it — we'll show fewer videos like this")
      },
    },
  ]
}

export function Stats({ video }) {
  return video.live ? (
    <>{compact(video.views)} watching</>
  ) : (
    <>
      {viewsLabel(video.views)} • {timeAgo(video.days)}
    </>
  )
}

export function TimeBadge({ video }) {
  return video.live ? (
    <span className="badge badge--live">
      <i className="led led--red is-on" /> LIVE
    </span>
  ) : (
    <span className="badge badge--time">{formatDuration(video.duration)}</span>
  )
}

// YouTube-style hover preview: after a short dwell, a muted clip plays inside the card.
// Real videos use the embed iframe (no API quota); demo videos use their mp4.
// Skipped on touch devices, and only one preview plays at a time.
let activeStop = null
function useHoverPreview(video) {
  const [on, setOn] = useState(false)
  const timer = useRef(0)
  const stop = () => {
    clearTimeout(timer.current)
    setOn(false)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  const canHover = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches
  const playable = video.yt || !!video.src
  return {
    on,
    bind: canHover && playable && !video.live
      ? {
          onPointerEnter: () => {
            clearTimeout(timer.current)
            timer.current = setTimeout(() => {
              activeStop?.()
              activeStop = stop
              setOn(true)
            }, 700)
          },
          onPointerLeave: stop,
          onFocus: () => {},
          onBlur: stop,
        }
      : {},
  }
}

function Preview({ video }) {
  if (video.yt) {
    const q = `autoplay=1&mute=1&controls=0&disablekb=1&modestbranding=1&playsinline=1&rel=0&iv_load_policy=3&loop=1&playlist=${video.id}`
    return (
      <iframe
        className="vthumb__preview"
        title=""
        tabIndex={-1}
        aria-hidden="true"
        allow="autoplay; encrypted-media"
        src={`https://www.youtube-nocookie.com/embed/${video.id}?${q}`}
      />
    )
  }
  return <video className="vthumb__preview" src={video.src} autoPlay muted loop playsInline preload="none" />
}

export default function VideoCard({ video, reason }) {
  const hp = useHoverPreview(video)
  const ch = getChannel(video.channel)
  const menu = useVideoMenu(video)
  const url = `/watch?v=${video.id}`

  return (
    <article className="vcard">
      <Link to={url} className={`vthumb${hp.on ? ' is-previewing' : ''}`} aria-label={video.title} {...hp.bind}>
        <Thumbnail video={video} />
        {hp.on && <Preview video={video} />}
        <TimeBadge video={video} />
      </Link>
      <div className="vmeta">
        <Link to={`/channel/${ch.id}`} className="vmeta__avatar" aria-label={ch.name}>
          <Avatar channel={ch} />
        </Link>
        <div className="vmeta__text">
          <h3 className="vmeta__title clamp-2">
            <Link to={url}>{video.title}</Link>
          </h3>
          <Link to={`/channel/${ch.id}`} className="vmeta__ch">
            {ch.name}
            {ch.verified && <Verified />}
          </Link>
          <p className="vmeta__stats">
            <Stats video={video} />
          </p>
          {reason && (
            <p className="vmeta__why clamp-1" title={`Because you searched “${reason}”`}>
              <Sparkles size={12} aria-hidden="true" /> Because you searched “{reason}”
            </p>
          )}
        </div>
        <MenuButton items={menu} />
      </div>
    </article>
  )
}

export function SkeletonCard() {
  return (
    <div className="vcard" aria-hidden="true">
      <div className="vthumb skel" />
      <div className="vmeta">
        <span className="skel skel--circle" />
        <div className="vmeta__text">
          <div className="skel skel--line" style={{ width: '92%' }} />
          <div className="skel skel--line" style={{ width: '60%' }} />
        </div>
      </div>
    </div>
  )
}
