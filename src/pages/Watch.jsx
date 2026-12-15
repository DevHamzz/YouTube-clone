import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BellRing, Clock, Download, Share2, ThumbsDown, ThumbsUp } from 'lucide-react'
import Player from '../components/Player'
import YouTubePlayer from '../components/YouTubePlayer'
import Comments from '../components/Comments'
import Avatar, { Verified } from '../components/Avatar'
import Switch from '../components/Switch'
import VideoRow from '../components/VideoRow'
import EmptyState from '../components/EmptyState'
import { getChannel, related } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchRelated } from '../api/service'
import { useAsync, useVideo } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { absoluteUrl, compact, copyText, subsLabel, timeAgo, viewsLabel } from '../utils/format'
import { useDocumentTitle } from '../utils/hooks'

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
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen((o) => !o))}
    >
      <p className="desc__meta">
        {video.live ? `${compact(video.views)} watching now` : `${viewsLabel(video.views)}  ·  ${timeAgo(video.days)}`}
        <span className="desc__tags">{tags.join('  ')}</span>
      </p>
      <p className="desc__text">{video.description || 'No description.'}</p>
      <span className="desc__more">{open ? 'Show less' : '…more'}</span>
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

  const id = params.get('v')
  const { video, loading } = useVideo(id)
  const ch = video ? getChannel(video.channel) : null
  useDocumentTitle(video?.title)

  useEffect(() => {
    if (!video) return
    dispatch({ type: 'watched', id: video.id })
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
  const saved = state.watchLater.includes(video.id)
  const likeCount = (video.likes ?? Math.round(video.views * 0.032)) + (liked ? 1 : 0)

  const share = async () => {
    const ok = await copyText(absoluteUrl(`/watch?v=${video.id}`))
    toast(ok ? 'Link copied to clipboard' : 'Could not copy the link')
  }

  const PlayerComponent = video.yt ? YouTubePlayer : Player
  const player = (
    <PlayerComponent
      key={video.id}
      video={video}
      theater={theater}
      onTheater={() => setTheater((t) => !t)}
      autoplay
      onEnded={() => state.autoplay && rel[0] && nav(`/watch?v=${rel[0].id}`)}
    />
  )

  return (
    <>
      {theater && <div className="theater">{player}</div>}
      <div className="watch">
        <div className="watch__primary">
          {!theater && player}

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

              <button type="button" className="keycap keycap--paper" onClick={share}>
                <Share2 size={18} /> <span>Share</span>
              </button>
              <button
                type="button"
                className="keycap keycap--paper"
                aria-pressed={saved}
                onClick={() => {
                  dispatch({ type: 'later', id: video.id })
                  toast(saved ? 'Removed from Watch later' : 'Saved to Watch later')
                }}
              >
                <Clock size={18} /> <span>{saved ? 'Saved' : 'Save'}</span>
              </button>
              {!video.yt && (
                <button type="button" className="keycap keycap--paper watch__dl" onClick={() => toast('Download started (demo)')}>
                  <Download size={18} /> <span>Download</span>
                </button>
              )}
            </div>
          </div>

          <Description video={video} />
          <Comments video={video} />
        </div>

        <aside className="watch__side" aria-label="Up next">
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
