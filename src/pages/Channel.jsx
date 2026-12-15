import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BellRing, Calendar, Eye, Film, Info, Users } from 'lucide-react'
import Art from '../components/Art'
import Avatar, { Verified } from '../components/Avatar'
import EmptyState from '../components/EmptyState'
import Thumbnail from '../components/Thumbnail'
import VideoCard from '../components/VideoCard'
import { channelVideos, getChannel, isStaticChannel } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchChannel, fetchUploads, uploadsId } from '../api/service'
import { usePaged } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { blurb, compact, subsLabel } from '../utils/format'
import { useDocumentTitle } from '../utils/hooks'

const TABS = ['Home', 'Videos', 'About']
const SORTS = ['Latest', 'Popular', 'Oldest']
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

  const uploads = usePaged((token) => fetchUploads(uploadsId(id), token), [id, apiReady], apiReady && status !== 'missing')

  const vids = useMemo(() => {
    const base = isStatic ? channelVideos(id) : uploads.videos
    return base.filter((v) => !state.hidden.includes(v.id))
  }, [isStatic, id, uploads.videos, state.hidden])

  const sorted = useMemo(() => {
    const l = [...vids]
    if (sort === 'Latest') l.sort((a, b) => a.days - b.days)
    if (sort === 'Popular') l.sort((a, b) => b.views - a.views)
    if (sort === 'Oldest') l.sort((a, b) => b.days - a.days)
    return l
  }, [vids, sort])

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
  const stats = [ch.handle, subsLabel(ch, subbed ? 1 : 0), `${compact(videoCount)} videos`].filter(Boolean).join(' • ')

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
              {!isStatic && uploads.next && (
                <div className="loadmore">
                  <button type="button" className="keycap keycap--blue" disabled={uploads.more} onClick={uploads.loadMore}>
                    {uploads.more ? 'Loading…' : 'Load more videos'}
                  </button>
                </div>
              )}
            </>
          ) : (
            <EmptyState title="No videos yet" text="This channel hasn't uploaded anything." />
          )}
        </>
      )}

      {tab === 'About' && (
        <section className="about panel">
          <h2><Info size={20} /> About</h2>
          <p>{ch.about || 'This channel has no description.'}</p>
          <ul className="about__stats">
            {ch.joined !== '' && <li><Calendar size={18} /> Joined {ch.joined}</li>}
            <li><Users size={18} /> {subsLabel(ch)}</li>
            <li><Eye size={18} /> {compact(totalViews)} total views</li>
            <li><Film size={18} /> {compact(videoCount)} videos</li>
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
