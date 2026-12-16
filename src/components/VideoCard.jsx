import { Link } from 'react-router-dom'
import { Clock, EyeOff, Share2, ListPlus, Sparkles } from 'lucide-react'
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
  return [
    {
      icon: <Clock size={18} />,
      label: saved ? 'Remove from Watch later' : 'Save to Watch later',
      onClick: () => {
        dispatch({ type: 'later', id: video.id })
        toast(saved ? 'Removed from Watch later' : 'Saved to Watch later')
      },
    },
    { icon: <ListPlus size={18} />, label: 'Add to queue', onClick: () => toast('Added to queue') },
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

export default function VideoCard({ video, reason }) {
  const ch = getChannel(video.channel)
  const menu = useVideoMenu(video)
  const url = `/watch?v=${video.id}`

  return (
    <article className="vcard">
      <Link to={url} className="vthumb" aria-label={video.title}>
        <Thumbnail video={video} />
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
