import { useMemo, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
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

// Filter menus (value → label). Values go in the URL so a filtered search can be shared.
const DATES = { any: 'Any time', hour: 'Last hour', today: 'Today', week: 'This week', month: 'This month', year: 'This year' }
const DURATIONS = { any: 'Any length', short: 'Under 4 minutes', medium: '4 – 20 minutes', long: 'Over 20 minutes' }
const SORTS = { relevance: 'Relevance', date: 'Upload date', viewCount: 'View count', rating: 'Rating' }
const DATE_DAYS = { hour: 0, today: 1, week: 7, month: 30, year: 365 }

// Round the cut-off down so the same filter gives the same request (and a cache hit)
// for a while instead of a new 100-unit search every millisecond.
function publishedAfter(date, now = Date.now()) {
  const ms = { hour: 3600e3, today: 86400e3, week: 7 * 86400e3, month: 30 * 86400e3, year: 365 * 86400e3 }[date]
  if (!ms) return undefined
  const step = date === 'hour' ? 600e3 : 3600e3
  return new Date(Math.floor((now - ms) / step) * step).toISOString()
}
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
  const [params, setParams] = useSearchParams()
  const q = params.get('search_query') || ''
  const isTag = q.startsWith('#')
  const { state } = useStore()
  const quota = useQuota()
  const pick = (key, allowed, fallback) => {
    const v = params.get(key)
    const ok = Array.isArray(allowed) ? allowed.includes(v) : Object.hasOwn(allowed, v ?? '')
    return ok ? v : fallback
  }
  const type = pick('type', TYPES, 'All')
  const date = pick('date', DATES, 'any')
  const dur = pick('dur', DURATIONS, 'any')
  const sort = pick('sort', SORTS, 'relevance')
  const [showFilters, setShowFilters] = useState(false)
  const setParam = (key, value, def) => {
    const next = new URLSearchParams(params)
    if (value === def) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }
  const activeFilters = [date !== 'any', dur !== 'any', sort !== 'relevance'].filter(Boolean).length
  // Date and duration only apply to videos (same as YouTube).
  const videoOnly = date !== 'any' || dur !== 'any'
  const effType = videoOnly && (type === 'All' || type === 'Channels') ? 'Videos' : type
  useDocumentTitle(q ? `${q} - Search` : 'Search')

  // Debounce the query and filter so quick changes never trigger extra API searches.
  const dq = useDebouncedValue(q, 350)
  const dType = useDebouncedValue(effType, 250)
  const dDate = useDebouncedValue(date, 250)
  const dDur = useDebouncedValue(dur, 250)
  const dSort = useDebouncedValue(sort, 250)
  const apiReady = HAS_KEY && !quota.blocked
  const paged = usePaged(
    (token) =>
      searchAll(dq, {
        type: API_TYPE[dType],
        eventType: dType === 'Live' ? 'live' : undefined,
        order: dSort === 'relevance' ? undefined : dSort,
        videoDuration: dDur === 'any' ? undefined : dDur,
        publishedAfter: publishedAfter(dDate),
        pageToken: token,
      }),
    [dq, dType, dDate, dDur, dSort, apiReady],
    apiReady && !!dq.trim(),
  )
  const live = apiReady && !paged.error

  const local = useMemo(() => search(isTag ? q.slice(1) : q), [q, isTag])
  const fakeLoading = useFakeLoading([q, effType, date, dur, sort], 380)
  const loading = live
    ? q !== dq || effType !== dType || date !== dDate || dur !== dDur || sort !== dSort || paged.loading
    : fakeLoading

  const sourceVideos = live ? paged.videos : local.videos
  const sourceChannels = live ? paged.channels : local.channels
  let vids = sourceVideos.filter((v) => !state.hidden.includes(v.id))
  if (!live) {
    // Demo catalogue: apply the same filters locally.
    if (date !== 'any') vids = vids.filter((v) => v.days <= DATE_DAYS[date])
    if (dur === 'short') vids = vids.filter((v) => v.duration < 240)
    if (dur === 'medium') vids = vids.filter((v) => v.duration >= 240 && v.duration <= 1200)
    if (dur === 'long') vids = vids.filter((v) => v.duration > 1200)
    if (sort === 'date') vids = [...vids].sort((a, b) => a.days - b.days)
    if (sort === 'viewCount' || sort === 'rating') vids = [...vids].sort((a, b) => b.views - a.views)
  }

  const showChannels = effType === 'All' || effType === 'Channels'
  const showVideos = effType !== 'Channels'
  const shownVideos = !live && effType === 'Live' ? vids.filter((v) => v.live) : vids
  const chList = effType === 'All' ? sourceChannels.slice(0, 2) : sourceChannels
  const empty = (showChannels ? chList.length : 0) + (showVideos ? shownVideos.length : 0) === 0

  return (
    <div className="results">
      {!live && <ApiNotice error={paged.error} />}
      {isTag && <h1 className="page-title hashtag">{q}</h1>}
      <div className="results__filters">
        {TYPES.map((t) => (
          <button
            key={t}
            type="button"
            className="keycap keycap--paper keycap--sm keycap--round chip"
            aria-pressed={effType === t}
            onClick={() => setParam('type', t, 'All')}
          >
            {t}
          </button>
        ))}
        <button
          type="button"
          className="keycap keycap--yellow keycap--sm keycap--round chip filterbtn"
          aria-expanded={showFilters}
          onClick={() => setShowFilters((o) => !o)}
        >
          <SlidersHorizontal size={15} /> Filters{activeFilters ? ` · ${activeFilters}` : ''}
        </button>
      </div>
      {showFilters && (
        <div className="sfilters panel" role="group" aria-label="Search filters">
          {[
            ['Upload date', 'date', DATES, date, 'any'],
            ['Duration', 'dur', DURATIONS, dur, 'any'],
            ['Sort by', 'sort', SORTS, sort, 'relevance'],
          ].map(([title, key, opts, cur, def]) => (
            <fieldset key={key} className="sfilters__col">
              <legend>{title}</legend>
              {Object.entries(opts).map(([val, label]) => (
                <button key={val} type="button" className="sfilters__opt" aria-pressed={cur === val} onClick={() => setParam(key, val, def)}>
                  {label}
                </button>
              ))}
            </fieldset>
          ))}
          {activeFilters > 0 && (
            <button
              type="button"
              className="keycap keycap--paper keycap--sm"
              onClick={() => {
                const next = new URLSearchParams(params)
                ;['date', 'dur', 'sort'].forEach((k) => next.delete(k))
                setParams(next, { replace: true })
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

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
