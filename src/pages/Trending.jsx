import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import ApiNotice from '../components/ApiNotice'
import ChipBar from '../components/ChipBar'
import EmptyState from '../components/EmptyState'
import VideoRow from '../components/VideoRow'
import { videos } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchSource } from '../api/service'
import { usePaged } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { useDocumentTitle } from '../utils/hooks'

// Each tab has a local filter (demo catalogue) and a YouTube source (live data).
const TABS = {
  Now: { local: () => true, src: { kind: 'chart' } },
  Music: {
    local: (v) => v.tags.includes('Music') || v.tags.includes('Mixes'),
    src: { kind: 'chart', categoryId: '10', q: 'music' },
  },
  Movies: {
    local: (v) => ['Nollywood', 'Martial Arts Movies', 'Korean dramas', 'Chinese television dramas'].some((t) => v.tags.includes(t)),
    src: { kind: 'chart', categoryId: '1', q: 'full movie' },
  },
  News: { local: (v) => v.tags.includes('News'), src: { kind: 'chart', categoryId: '25', q: 'news' } },
  Live: { local: (v) => v.live, src: { kind: 'search', q: '', eventType: 'live' } },
  Gaming: {
    local: (v) => /gam|play|minecraft|fifa|level/i.test(`${v.title} ${v.tags.join(' ')}`),
    src: { kind: 'chart', categoryId: '20', q: 'gaming' },
  },
  Sports: {
    local: (v) => /sport|football|match|goal|league|boxing/i.test(`${v.title} ${v.tags.join(' ')}`),
    src: { kind: 'chart', categoryId: '17', q: 'sports highlights' },
  },
  Learning: {
    local: (v) => v.tags.includes('Coding') || /learn|tutorial|course|how to/i.test(v.title),
    src: { kind: 'chart', categoryId: '27', q: 'tutorial learn' },
  },
  Podcasts: { local: (v) => v.tags.includes('Podcasts'), src: { kind: 'search', q: 'podcast full episode' } },
}

export default function Trending() {
  const [params, setParams] = useSearchParams()
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'Now'
  const { state } = useStore()
  const quota = useQuota()
  useDocumentTitle('Trending')

  const apiReady = HAS_KEY && !quota.blocked
  const paged = usePaged((token) => fetchSource(TABS[tab].src, token), [tab, apiReady], apiReady)
  const live = apiReady && !paged.error

  const list = useMemo(() => {
    if (live) return paged.videos.filter((v) => !state.hidden.includes(v.id))
    return videos
      .filter((v) => TABS[tab].local(v) && !state.hidden.includes(v.id))
      .sort((a, b) => {
        // Fresh and popular videos rank higher.
        const score = (v) => v.views / (1 + Math.min(v.days, 3650) / 14)
        return score(b) - score(a)
      })
      .slice(0, 20)
  }, [live, paged.videos, tab, state.hidden])

  return (
    <div className="listpage">
      <h1 className="page-title">Trending</h1>
      {!live && <ApiNotice error={paged.error} />}
      <ChipBar
        chips={Object.keys(TABS)}
        active={tab}
        onChange={(t) => setParams(t === 'Now' ? {} : { tab: t })}
      />
      {live && paged.loading ? (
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
      ) : list.length === 0 ? (
        <EmptyState title="Nothing trending here" text="Check back soon." />
      ) : (
        <>
          <div className="results__list">
            {list.map((v, i) => <VideoRow key={v.id} video={v} size="lg" rank={i + 1} showDesc />)}
          </div>
          {live && paged.next && (
            <div className="loadmore">
              <button type="button" className="keycap keycap--blue" disabled={paged.more} onClick={paged.loadMore}>
                {paged.more ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
