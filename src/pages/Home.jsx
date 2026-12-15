import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ApiNotice from '../components/ApiNotice'
import ChipBar from '../components/ChipBar'
import EmptyState from '../components/EmptyState'
import VideoCard, { SkeletonCard } from '../components/VideoCard'
import { CHIPS, getVideo, mixedVideos } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchSource, sourceForChip } from '../api/service'
import { usePaged } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { useDebouncedValue, useDocumentTitle, useFakeLoading } from '../utils/hooks'

const PAGE = 12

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
  const loading = live ? chip !== dChip || paged.loading : fakeLoading

  const list = useMemo(() => {
    const visible = (live ? paged.videos : mixedVideos).filter((v) => !state.hidden.includes(v.id))
    if (live) return chip === 'New to you' ? visible.filter((v) => !state.history.includes(v.id)) : visible
    switch (chip) {
      case 'All':
        return visible
      case 'Recently Uploaded':
        return [...visible].sort((a, b) => a.days - b.days).slice(0, 24)
      case 'Watched':
        return state.history.map(getVideo).filter((v) => v && !state.hidden.includes(v.id))
      case 'New to you':
        return visible.filter((v) => !state.history.includes(v.id))
      default:
        return visible.filter((v) => v.tags.includes(chip))
    }
  }, [live, paged.videos, chip, state.hidden, state.history])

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
