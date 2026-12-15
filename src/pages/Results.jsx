import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ApiNotice from '../components/ApiNotice'
import Avatar, { Verified } from '../components/Avatar'
import EmptyState from '../components/EmptyState'
import VideoRow from '../components/VideoRow'
import { search } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { searchAll } from '../api/service'
import { usePaged } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { subsLabel } from '../utils/format'
import { useDebouncedValue, useDocumentTitle, useFakeLoading } from '../utils/hooks'

const TYPES = ['All', 'Videos', 'Channels', 'Live']
const API_TYPE = { All: 'video,channel', Videos: 'video', Channels: 'channel', Live: 'video' }

function ChannelResult({ ch }) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const subbed = state.subs.includes(ch.id)
  return (
    <article className="chresult panel">
      <Link to={`/channel/${ch.id}`}><Avatar channel={ch} size={96} /></Link>
      <div className="chresult__body">
        <h3>
          <Link to={`/channel/${ch.id}`}>{ch.name}{ch.verified && <Verified />}</Link>
        </h3>
        <p className="vmeta__stats">{[ch.handle, subsLabel(ch)].filter(Boolean).join(' • ')}</p>
        <p className="clamp-2">{ch.about}</p>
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
        {subbed ? 'Subscribed' : 'Subscribe'}
      </button>
    </article>
  )
}

export default function Results() {
  const [params] = useSearchParams()
  const q = params.get('search_query') || ''
  const { state } = useStore()
  const quota = useQuota()
  const [type, setType] = useState('All')
  useDocumentTitle(q ? `${q} - Search` : 'Search')

  // Debounce the query and filter so quick changes never trigger extra API searches.
  const dq = useDebouncedValue(q, 350)
  const dType = useDebouncedValue(type, 250)
  const apiReady = HAS_KEY && !quota.blocked
  const paged = usePaged(
    (token) =>
      searchAll(dq, { type: API_TYPE[dType], eventType: dType === 'Live' ? 'live' : undefined, pageToken: token }),
    [dq, dType, apiReady],
    apiReady && !!dq.trim(),
  )
  const live = apiReady && !paged.error

  const local = useMemo(() => search(q), [q])
  const fakeLoading = useFakeLoading([q, type], 380)
  const loading = live ? q !== dq || type !== dType || paged.loading : fakeLoading

  const sourceVideos = live ? paged.videos : local.videos
  const sourceChannels = live ? paged.channels : local.channels
  const vids = sourceVideos.filter((v) => !state.hidden.includes(v.id))

  const showChannels = type === 'All' || type === 'Channels'
  const showVideos = type !== 'Channels'
  const shownVideos = !live && type === 'Live' ? vids.filter((v) => v.live) : vids
  const chList = type === 'All' ? sourceChannels.slice(0, 2) : sourceChannels
  const empty = (showChannels ? chList.length : 0) + (showVideos ? shownVideos.length : 0) === 0

  return (
    <div className="results">
      {!live && <ApiNotice error={paged.error} />}
      <div className="results__filters">
        {TYPES.map((t) => (
          <button
            key={t}
            type="button"
            className="keycap keycap--paper keycap--sm keycap--round chip"
            aria-pressed={type === t}
            onClick={() => setType(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="results__list">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="vrow vrow--lg" aria-hidden="true">
              <div className="vthumb skel" />
              <div className="vrow__body">
                <div className="skel skel--line" style={{ width: '70%' }} />
                <div className="skel skel--line" style={{ width: '40%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : empty ? (
        <EmptyState title={`No results for “${q}”`} text="Try different keywords or check your spelling.">
          <Link to="/" className="keycap keycap--red">Back to home</Link>
        </EmptyState>
      ) : (
        <>
          <div className="results__list">
            {showChannels && chList.map((c) => <ChannelResult key={c.id} ch={c} />)}
            {showVideos && shownVideos.map((v) => <VideoRow key={v.id} video={v} size="lg" showDesc />)}
          </div>
          {live && paged.next && (
            <div className="loadmore">
              <button type="button" className="keycap keycap--blue" disabled={paged.more} onClick={paged.loadMore}>
                {paged.more ? 'Loading…' : 'Load more results'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
