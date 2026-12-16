import { Link } from 'react-router-dom'
import { Clock, History, ListVideo, ThumbsUp, Trash2 } from 'lucide-react'
import EmptyState from '../components/EmptyState'
import VideoCard from '../components/VideoCard'
import VideoRow from '../components/VideoRow'
import Thumbnail from '../components/Thumbnail'
import { getVideo } from '../data'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { useDocumentTitle } from '../utils/hooks'

const KINDS = {
  history: {
    title: 'Watch history',
    icon: History,
    key: 'history',
    emptyTitle: 'No watch history yet',
    emptyText: 'Videos you watch will appear here.',
  },
  'watch-later': {
    title: 'Watch later',
    icon: Clock,
    key: 'watchLater',
    emptyTitle: 'Nothing saved for later',
    emptyText: 'Use “Save” on any video to add it to this list.',
  },
  liked: {
    title: 'Liked videos',
    icon: ThumbsUp,
    key: 'liked',
    emptyTitle: 'No liked videos yet',
    emptyText: 'Videos you like will be collected here.',
  },
}

function useList(key, hidden) {
  const { state } = useStore()
  return state[key].map(getVideo).filter((v) => v && !hidden.includes(v.id))
}

export function LibraryList({ kind }) {
  const cfg = KINDS[kind]
  const { state, dispatch } = useStore()
  const toast = useToast()
  const list = useList(cfg.key, state.hidden)
  const Icon = cfg.icon
  useDocumentTitle(cfg.title)

  const remove = (id) => {
    if (kind === 'history') dispatch({ type: 'unwatch', id })
    if (kind === 'watch-later') dispatch({ type: 'later', id })
    if (kind === 'liked') dispatch({ type: 'like', id })
  }

  return (
    <div className="listpage">
      <header className="listpage__head">
        <h1 className="page-title"><Icon size={26} /> {cfg.title}</h1>
        {kind === 'history' && list.length > 0 && (
          <button
            type="button"
            className="keycap keycap--paper keycap--sm"
            onClick={() => {
              dispatch({ type: 'clearHistory' })
              toast('Watch history cleared')
            }}
          >
            <Trash2 size={16} /> Clear all history
          </button>
        )}
      </header>

      {list.length === 0 ? (
        <EmptyState title={cfg.emptyTitle} text={cfg.emptyText}>
          <Link to="/" className="keycap keycap--red">Find something to watch</Link>
        </EmptyState>
      ) : (
        <div className="results__list">
          {list.map((v) => (
            <VideoRow key={v.id} video={v} size="lg" showDesc onRemove={() => remove(v.id)} />
          ))}
        </div>
      )}
    </div>
  )
}

function Shelf({ kind, to }) {
  const cfg = KINDS[kind]
  const { state } = useStore()
  const list = useList(cfg.key, state.hidden)
  const Icon = cfg.icon
  return (
    <section className="shelf">
      <header className="shelf__head">
        <h2 className="sect__title"><Icon size={22} /> {cfg.title}</h2>
        <Link to={to} className="keycap keycap--paper keycap--sm">See all</Link>
      </header>
      {list.length === 0 ? (
        <p className="shelf__empty">{cfg.emptyText}</p>
      ) : (
        <div className="vgrid vgrid--shelf">
          {list.slice(0, 4).map((v) => <VideoCard key={v.id} video={v} />)}
        </div>
      )}
    </section>
  )
}

function Playlists() {
  const { state } = useStore()
  const pls = state.playlists || []
  return (
    <section className="shelf">
      <header className="shelf__head">
        <h2 className="sect__title"><ListVideo size={22} /> Playlists</h2>
      </header>
      {pls.length === 0 ? (
        <p className="shelf__empty">Use “Save” on any video, then “New playlist”.</p>
      ) : (
        <div className="vgrid vgrid--shelf">
          {pls.map((pl) => {
            const first = pl.videos.map(getVideo).find(Boolean)
            return (
              <Link key={pl.id} to={`/playlist/${pl.id}`} className="plcard">
                <span className="vthumb">
                  {first ? <Thumbnail video={first} /> : <span className="plcard__empty"><ListVideo size={36} /></span>}
                  <span className="plcard__count"><ListVideo size={14} /> {pl.videos.length}</span>
                </span>
                <strong className="clamp-2">{pl.name}</strong>
                <small>View full playlist</small>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default function Library() {
  useDocumentTitle('Library')
  return (
    <div className="listpage">
      <h1 className="page-title">Library</h1>
      <Playlists />
      <Shelf kind="history" to="/history" />
      <Shelf kind="watch-later" to="/watch-later" />
      <Shelf kind="liked" to="/liked" />
    </div>
  )
}
