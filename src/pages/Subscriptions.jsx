import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../components/Avatar'
import EmptyState from '../components/EmptyState'
import VideoCard from '../components/VideoCard'
import { channelVideos, getChannel, isStaticChannel, videos } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchUploads, uploadsId } from '../api/service'
import { useAsync } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { useDocumentTitle } from '../utils/hooks'

export default function Subscriptions() {
  useDocumentTitle('Subscriptions')
  const { state } = useStore()
  const quota = useQuota()
  const channels = state.subs.map(getChannel).filter(Boolean)

  // Latest uploads of subscribed YouTube channels (2 cached units each, up to 12 channels, newest 8 per channel).
  const ytIds = state.subs.filter((id) => !isStaticChannel(id) && /^UC[\w-]{22}$/.test(id)).slice(0, 12)
  const remote = useAsync(
    async () => {
      const lists = await Promise.all(ytIds.map((id) => fetchUploads(uploadsId(id)).then((r) => r.videos.slice(0, 8)).catch(() => [])))
      return lists.flat()
    },
    [ytIds.join(',')],
    HAS_KEY && !quota.blocked && ytIds.length > 0,
  )

  const feed = useMemo(() => {
    const local = videos.filter((v) => state.subs.includes(v.channel))
    return [...local, ...(remote.data || [])]
      .filter((v) => !state.hidden.includes(v.id))
      .sort((a, b) => a.days - b.days)
  }, [state.subs, state.hidden, remote.data])

  if (channels.length === 0) {
    return (
      <EmptyState title="Don't miss new videos" text="Subscribe to channels and their latest uploads will show up here.">
        <Link to="/" className="keycap keycap--red">Explore channels</Link>
      </EmptyState>
    )
  }

  return (
    <div className="listpage">
      <h1 className="page-title">Subscriptions</h1>
      <ul className="strip" aria-label="Your channels">
        {channels.map((c) => (
          <li key={c.id}>
            <Link to={`/channel/${c.id}`} className="strip__item">
              <Avatar channel={c} size={64} />
              <span className="clamp-1">{c.name}</span>
              {isStaticChannel(c.id) && <small>{channelVideos(c.id).length} videos</small>}
            </Link>
          </li>
        ))}
      </ul>
      <h2 className="sect__title">Latest</h2>
      {remote.loading && <p className="comments__note">Checking for new uploads…</p>}
      {!HAS_KEY && ytIds.length > 0 && <p className="comments__note">Add a YouTube API key to load the latest uploads of the real channels you follow.</p>}
      {feed.length === 0 && !remote.loading && <p className="comments__note">No recent uploads from your channels yet.</p>}
      <div className="vgrid">{feed.map((v) => <VideoCard key={v.id} video={v} />)}</div>
    </div>
  )
}
