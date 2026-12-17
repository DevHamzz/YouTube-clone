import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ApiNotice from '../components/ApiNotice'
import ChipBar from '../components/ChipBar'
import EmptyState from '../components/EmptyState'
import VideoCard, { SkeletonCard } from '../components/VideoCard'
import { CHIPS, getVideo, mixedVideos } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchPersonalized, fetchSource, sourceForChip } from '../api/service'
import { useAsync, usePaged } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { useAllProgress, ratio } from '../utils/progress'
import { buildProfile, rankFeed } from '../utils/interests'
import { useDebouncedValue, useDocumentTitle, useFakeLoading } from '../utils/hooks'

const PAGE = 12
const HEAD = 24 // the first chart page is the part we re-rank; later pages append in order

export default function Home() {
  useDocumentTitle('')
  const { state } = useStore()
  const quota = useQuota()
  const [chip, setChip] = useState('All')
  const [count, setCount] = useState(PAGE)
  const sentinel = useRef(null)

  // Live YouTube data when a key is set and quota remains; otherwise the demo catalogue.
  // The chip is debounced so rapid clicking can't fire a burst of (expensive) searches.
  const apiReady = HAS_KEY && !quota.blocked
  const dChip = useDebouncedValue(chip, 300)
  const src = useMemo(() => sourceForChip(dChip), [dChip])
  const paged = usePaged((token) => fetchSource(src, token), [dChip, apiReady], apiReady && dChip !== 'Watched')
  const live = apiReady && chip !== 'Watched' && !paged.error
  const fakeLoading = useFakeLoading([chip])

  // ── personalisation (only on the "All" feed) ──
  const profile = useMemo(
    () => buildProfile({ searchLog: state.searchLog, history: state.history, liked: state.liked, subs: state.subs, muted: state.muted }),
    [state.searchLog, state.history, state.liked, state.subs, state.muted],
  )
  const tuned = (profile.active || profile.hasMuted) && chip === 'All'
  const topQueries = profile.topics.slice(0, 2).map((t) => t.q)
  const topKey = topQueries.join('|')
  const personal = useAsync(() => fetchPersonalized(topQueries), [topKey, apiReady], live && tuned && profile.active && dChip === 'All')
  const waitingPersonal = live && tuned && profile.active && dChip === 'All' && personal.loading

  // "Continue watching": videos you started but didn't finish, most recent first.
  const prog = useAllProgress()
  const resume = useMemo(
    () =>
      Object.entries(prog)
        .filter(([id, p]) => ratio(p) > 0 && !state.hidden.includes(id))
        .sort((a, b) => b[1].at - a[1].at)
        .map(([id]) => getVideo(id))
        .filter(Boolean)
        .slice(0, 6),
    [prog, state.hidden],
  )

  const loading = live ? chip !== dChip || paged.loading || waitingPersonal : fakeLoading

  const { list, why } = useMemo(() => {
    const ok = (v) => !state.hidden.includes(v.id)
    const visible = (live ? paged.videos : mixedVideos).filter(ok)
    const plain = (l) => ({ list: l, why: new Map() })
    if (live) {
      if (chip === 'New to you') return plain(visible.filter((v) => !state.history.includes(v.id)))
      if (!tuned) return plain(visible)
      // Blend topic results into the first page, rank, then keep later pages in order.
      const head = visible.slice(0, HEAD)
      const tail = visible.slice(HEAD)
      const picks = new Map()
      const pool = new Map(head.map((v) => [v.id, v]))
      for (const { q, videos } of personal.data || []) {
        videos.filter(ok).forEach((v) => {
          picks.set(v.id, q)
          pool.set(v.id, v)
        })
      }
      const ranked = rankFeed([...pool.values()], profile, { personal: picks })
      const seen = new Set(ranked.list.map((v) => v.id))
      return { list: [...ranked.list, ...tail.filter((v) => !seen.has(v.id))], why: ranked.why }
    }
    switch (chip) {
      case 'All':
        return tuned ? rankFeed(visible, profile) : plain(visible)
      case 'Recently Uploaded':
        return plain([...visible].sort((a, b) => a.days - b.days).slice(0, 24))
      case 'Watched':
        return plain(state.history.map(getVideo).filter((v) => v && !state.hidden.includes(v.id)))
      case 'New to you':
        return plain(visible.filter((v) => !state.history.includes(v.id)))
      default:
        return plain(visible.filter((v) => v.tags.includes(chip)))
    }
  }, [live, paged.videos, chip, state.hidden, state.history, tuned, personal.data, profile])

  useEffect(() => setCount(PAGE), [chip])

  // Chart feeds are ~free, so they load on scroll. Search feeds cost 100 units
  // per page, so they use an explicit "Load more" button instead.
  const autoMore = live ? src.kind === 'chart' && !!paged.next : count < list.length
  useEffect(() => {
    const el = sentinel.current
    if (!el || loading || !autoMore) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return
        if (live) paged.loadMore()
        else setCount((c) => c + PAGE)
      },
      { rootMargin: '400px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [loading, autoMore, live, list.length, paged.loadMore])

  const shown = live ? list : list.slice(0, count)

  return (
    <>
      {!live && chip !== 'Watched' && <ApiNotice error={paged.error} />}
      <ChipBar chips={CHIPS} active={chip} onChange={setChip} />

      {chip === 'All' && resume.length > 0 && (
        <section className="shelf" aria-label="Continue watching">
          <div className="shelf__head"><h2 className="sect__title">Continue watching</h2></div>
          <div className="vgrid vgrid--shelf">
            {resume.map((v) => <VideoCard key={v.id} video={v} />)}
          </div>
        </section>
      )}

      {loading ? (
        <div className="vgrid">
          {Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          title={chip === 'Watched' ? 'Nothing watched yet' : 'No videos here'}
          text={chip === 'Watched' ? 'Videos you open will show up here.' : 'Try a different category.'}
        >
          <Link to="/" className="keycap keycap--red" onClick={() => setChip('All')}>Browse all videos</Link>
        </EmptyState>
      ) : (
        <>
          <div className="vgrid">
            {shown.map((v) => <VideoCard key={v.id} video={v} />)}
          </div>
          {autoMore && <div ref={sentinel} className="sentinel" aria-hidden="true" />}
          {live && src.kind === 'search' && paged.next && (
            <div className="loadmore">
              <button type="button" className="keycap keycap--blue" disabled={paged.more} onClick={paged.loadMore}>
                {paged.more ? 'Loading…' : 'Load more videos'}
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}
