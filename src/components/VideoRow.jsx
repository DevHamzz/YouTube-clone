import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import Thumbnail from './Thumbnail'
import ProgressBar from './ProgressBar'
import Avatar, { Verified } from './Avatar'
import MenuButton from './MenuButton'
import { Stats, TimeBadge, useVideoMenu } from './VideoCard'
import { getChannel } from '../data'
import { blurb } from '../utils/format'

// Horizontal video layout: used for related videos, search results and library lists.
export default function VideoRow({ video, size = 'sm', rank, onRemove, showDesc = false, listId }) {
  const ch = getChannel(video.channel)
  const menu = useVideoMenu(video)
  const url = `/watch?v=${video.id}${listId ? `&list=${listId}` : ''}`
  const lg = size === 'lg'

  return (
    <article className={`vrow ${lg ? 'vrow--lg' : ''}`}>
      {rank != null && <span className="vrow__rank">{rank}</span>}
      <Link to={url} className="vthumb" aria-label={video.title}>
        <Thumbnail video={video} />
        <TimeBadge video={video} />
        <ProgressBar id={video.id} />
      </Link>
      <div className="vrow__body">
        <h3 className="vrow__title clamp-2">
          <Link to={url}>{video.title}</Link>
        </h3>
        {lg ? (
          <>
            <p className="vmeta__stats">
              <Stats video={video} />
            </p>
            <Link to={`/channel/${ch.id}`} className="vrow__channel">
              <Avatar channel={ch} size={26} />
              <span>{ch.name}</span>
              {ch.verified && <Verified />}
            </Link>
            {showDesc && <p className="vrow__desc clamp-2">{blurb(video)}</p>}
          </>
        ) : (
          <>
            <Link to={`/channel/${ch.id}`} className="vmeta__ch">
              {ch.name}
              {ch.verified && <Verified />}
            </Link>
            <p className="vmeta__stats">
              <Stats video={video} />
            </p>
          </>
        )}
      </div>
      <div className="vrow__actions">
        {onRemove && (
          <button type="button" className="icon-btn" aria-label="Remove from list" onClick={onRemove}>
            <X size={20} />
          </button>
        )}
        <MenuButton items={menu} />
      </div>
    </article>
  )
}
