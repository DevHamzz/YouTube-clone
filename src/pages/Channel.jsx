import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BellRing, Calendar, Eye, Film, Info, ListVideo, Users } from 'lucide-react'
import Art from '../components/Art'
import Avatar, { Verified } from '../components/Avatar'
import EmptyState from '../components/EmptyState'
import Thumbnail from '../components/Thumbnail'
import VideoCard from '../components/VideoCard'
import { channelVideos, getChannel, isStaticChannel } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchChannel, fetchChannelPlaylists, fetchChannelPopular, fetchUploads, uploadsId } from '../api/service'
import { useAsync, usePaged } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { blurb, compact, subsLabel } from '../utils/format'
import { useDocumentTitle } from '../utils/hooks'
import { useChannelSeo } from '../utils/seo'

const TABS = ['Home', 'Videos', 'Shorts', 'Playlists', 'About']
const SORTS = ['Latest', 'Popular']
const YT_CHANNEL = /^UC[\w-]{22}$/

export default function Channel() {
  const { id } = useParams()
  const { state, dispatch } = useStore()
  const quota = useQuota()
  const toast = useToast()
  const [tab, setTab] = useState('Home')
  const [sort, setSort] = useState('Latest')

  const isStatic = isStaticChannel(id)
  const apiReady = HAS_KEY && !quota.blocked && !isStatic && YT_CHANNEL.test(id)

  const [ch, setCh] = useState(() => getChannel(id))
  const [status, setStatus] = useState(() => (getChannel(id) ? 'ok' : apiReady ? 'loading' : 'missing'))

  // Refresh YouTube channels (cached 24h); demo channels are already complete.
  useEffect(() => {
    const known = getChannel(id)
    setCh(known)
    setStatus(known ? 'ok' : apiReady ? 'loading' : 'missing')
    if (!apiReady) return undefined
    let off = false
    fetchChannel(id)
      .then((c) => {
        if (off) return
        const next = c || getChannel(id)
        setCh(next)
        setStatus(next ? 'ok' : 'missing')
      })
      .catch(() => !off && setStatus(getChannel(id) ? 'ok' : 'missing'))
    return () => {
      off = true
    }
  }, [id, apiReady])
  useTabReset(id, setTab)
  useDocumentTitle(ch?.name)
  useChannelSeo(ch)

  const uploads = usePaged((token) => fetchUploads(uploadsId(id), token), [id, apiReady], apiReady && status !== 'missing')

  // "Popular" on a real channel asks YouTube for its most-viewed videos (not just sorting
  // what's loaded). Only runs once that sort is picked, and only on the Videos tab.
  const popularOn = apiReady && status !== 'missing' && tab === 'Videos' && sort === 'Popular'
  const popular = usePaged((token) => fetchChannelPopular(id, token), [id, popularOn], popularOn)
  const playlists = useAsync(() => fetchChannelPlaylists(id), [id, apiReady, tab], apiReady && status !== 'missing' && tab === 'Playlists')

  const vids = useMemo(() => {
    const base = isStatic ? channelVideos(id) : uploads.videos
    return base.filter((v) => !state.hidden.includes(v.id))
  }, [isStatic, id, uploads.videos, state.hidden])

  const shortsList = useMemo(() => vids.filter((v) => !v.live && v.duration > 0 && v.duration <= 60), [vids])

  const sorted = useMemo(() => {
    if (sort === 'Popular' && !isStatic && popular.videos.length) return popular.videos.filter((v) => !state.hidden.includes(v.id))
    const l = [...vids]
    if (sort === 'Latest') l.sort((a, b) => a.days - b.days)
    if (sort === 'Popular') l.sort((a, b) => b.views - a.views)
    return l
  }, [vids, sort, isStatic, popular.videos, state.hidden])
  const pager = sort === 'Popular' && !isStatic && popular.videos.length ? popular : uploads

  if (status === 'loading') {
    return (
      <div className="channel">
        <div className="channel__banner skel" />
      </div>
    )
  }

  if (!ch) {
    return (
      <EmptyState title="Channel not found" text="This channel doesn't exist.">
        <Link to="/" className="keycap keycap--red">Go home</Link>
      </EmptyState>
    )
  }

  const subbed = state.subs.includes(ch.id)
  const totalViews = ch.viewCount ?? vids.reduce((n, v) => n + v.views, 0)
  const featured = [...vids].sort((a, b) => a.days - b.days)[0]
  const videoCount = ch.videoCount ?? vids.length
  const stats = [ch.handle, subsLabel(ch, subbed ? 1 : 0), `${compact(videoCount)} ${videoCount === 1 ? 'video' : 'videos'}`].filter(Boolean).join(' • ')

  return (
    <div className="channel">
      <div className="channel__banner">
        {ch.banner ? <img src={ch.banner} alt="" /> : <Art seed={'banner:' + ch.id} W={1280} H={240} withTitle={false} />}
      </div>

      <header className="channel__head">
        <span className="channel__avatar"><Avatar channel={ch} size={128} /></span>
        <div className="channel__info">
          <h1>{ch.name}{ch.verified && <Verified />}</h1>
          <p className="channel__stats">{stats}</p>
          {ch.about && <p className="channel__about clamp-2">{ch.about}</p>}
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
      </header>

      <div className="tabs" role="tablist" aria-label="Channel sections">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={`tabs__tab ${tab === t ? 'is-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Home' && (
        <>
          {featured && (
            <section className="feature panel">
              <Link to={`/watch?v=${featured.id}`} className="feature__thumb vthumb">
                <Thumbnail video={featured} />
              </Link>
              <div>
                <span className="feature__tag">Latest upload</span>
                <h2><Link to={`/watch?v=${featured.id}`}>{featured.title}</Link></h2>
                <p className="clamp-2">{blurb(featured)}</p>
              </div>
            </section>
          )}
          <h2 className="sect__title">Videos</h2>
          {uploads.loading ? <p className="comments__note">Loading videos…</p> : (
            <div className="vgrid">{sorted.slice(0, 8).map((v) => <VideoCard key={v.id} video={v} />)}</div>
          )}
        </>
      )}

      {tab === 'Videos' && (
        <>
          <div className="results__filters">
            {SORTS.map((s) => (
              <button key={s} type="button" className="keycap keycap--paper keycap--sm keycap--round chip" aria-pressed={sort === s} onClick={() => setSort(s)}>
                {s}
              </button>
            ))}
          </div>
          {sorted.length ? (
            <>
              <div className="vgrid">{sorted.map((v) => <VideoCard key={v.id} video={v} />)}</div>
              {!isStatic && pager.next && (
                <div className="loadmore">
                  <button type="button" className="keycap keycap--blue" disabled={pager.more} onClick={pager.loadMore}>
                    {pager.more ? 'Loading…' : 'Load more videos'}
                  </button>
                </div>
              )}
            </>
          ) : (
            <EmptyState title="No videos yet" text="This channel hasn't uploaded anything." />
          )}
        </>
      )}

      {tab === 'Shorts' && (
        shortsList.length ? (
          <div className="vgrid">{shortsList.map((v) => <VideoCard key={v.id} video={v} />)}</div>
        ) : (
          <EmptyState title="No Shorts found" text={isStatic ? 'This channel has no Shorts.' : 'None of the loaded uploads are Shorts (60 seconds or less). Open the Videos tab and load more to look further back.'} />
        )
      )}

      {tab === 'Playlists' && (
        isStatic || !apiReady ? (
          <EmptyState title="No playlists" text="This channel hasn't made any public playlists." />
        ) : playlists.loading ? (
          <p className="comments__note">Loading playlists…</p>
        ) : (playlists.data?.items || []).length ? (
          <ul className="plgrid">
            {playlists.data.items.map((p) => (
              <li key={p.id} className="plgrid__item">
                <a href={`https://www.youtube.com/playlist?list=${encodeURIComponent(p.id)}`} target="_blank" rel="noopener noreferrer" className="plgrid__link">
                  <span className="vthumb">
                    {p.thumb ? <img src={p.thumb} alt="" loading="lazy" /> : <ListVideo size={40} />}
                    <span className="badge badge--time">{p.count} {p.count === 1 ? 'video' : 'videos'}</span>
                  </span>
                  <strong className="clamp-2">{p.title}</strong>
                  <small>Opens on YouTube</small>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No playlists" text="This channel hasn't made any public playlists." />
        )
      )}

      {tab === 'About' && (
        <section className="about panel">
          <h2><Info size={20} /> About</h2>
          <p>{ch.about || 'This channel has no description.'}</p>
          <ul className="about__stats">
            {ch.joined !== '' && <li><Calendar size={18} /> Joined {ch.joined}</li>}
            <li><Users size={18} /> {subsLabel(ch)}</li>
            <li><Eye size={18} /> {compact(totalViews)} total views</li>
            <li><Film size={18} /> {compact(videoCount)} {videoCount === 1 ? 'video' : 'videos'}</li>
          </ul>
        </section>
      )}
    </div>
  )
}

// Go back to the Home tab when navigating between channels.
function useTabReset(id, setTab) {
  useEffect(() => setTab('Home'), [id, setTab])
}
