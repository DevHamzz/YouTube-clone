import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ListVideo, Pencil, Play, Trash2 } from 'lucide-react'
import EmptyState from '../components/EmptyState'
import VideoRow from '../components/VideoRow'
import { getVideo } from '../data'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { useDocumentTitle } from '../utils/hooks'

export default function Playlist() {
  const { id } = useParams()
  const { state, dispatch } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const pl = (state.playlists || []).find((p) => p.id === id)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  useDocumentTitle(pl ? pl.name : 'Playlist')

  if (!pl) {
    return (
      <EmptyState title="Playlist not found" text="It may have been deleted.">
        <Link to="/library" className="keycap keycap--red">Back to library</Link>
      </EmptyState>
    )
  }
  const list = pl.videos.map(getVideo).filter((v) => v && !state.hidden.includes(v.id))

  const rename = (e) => {
    e.preventDefault()
    dispatch({ type: 'plRename', id: pl.id, name })
    setEditing(false)
  }

  return (
    <div className="listpage">
      <header className="listpage__head plhead">
        <div>
          {editing ? (
            <form className="newpl" onSubmit={rename}>
              <input autoFocus className="field" value={name} maxLength={60} aria-label="Playlist name" onChange={(e) => setName(e.target.value)} />
              <button type="submit" className="keycap keycap--red keycap--sm" disabled={!name.trim()}>Save</button>
              <button type="button" className="keycap keycap--paper keycap--sm" onClick={() => setEditing(false)}>Cancel</button>
            </form>
          ) : (
            <h1 className="page-title"><ListVideo size={26} /> {pl.name}</h1>
          )}
          <p className="plhead__meta">{list.length} video{list.length === 1 ? '' : 's'} · Private</p>
        </div>
        <div className="plhead__actions">
          {list.length > 0 && (
            <Link to={`/watch?v=${list[0].id}&list=${pl.id}`} className="keycap keycap--red">
              <Play size={18} /> Play all
            </Link>
          )}
          <button type="button" className="keycap keycap--paper keycap--sm" onClick={() => (setName(pl.name), setEditing(true))}>
            <Pencil size={16} /> Rename
          </button>
          <button
            type="button"
            className="keycap keycap--paper keycap--sm"
            onClick={() => {
              if (!window.confirm(`Delete “${pl.name}”?`)) return
              dispatch({ type: 'plDelete', id: pl.id })
              toast('Playlist deleted')
              nav('/library')
            }}
          >
            <Trash2 size={16} /> Delete
          </button>
        </div>
      </header>

      {list.length === 0 ? (
        <EmptyState title="This playlist is empty" text="Use “Save” on any video to add it here.">
          <Link to="/" className="keycap keycap--red">Find something to watch</Link>
        </EmptyState>
      ) : (
        <div className="results__list">
          {list.map((v, i) => (
            <div key={v.id} className="plitem">
              <span className="plitem__n">{i + 1}</span>
              <VideoRow
                video={v}
                size="lg"
                listId={pl.id}
                onRemove={() => dispatch({ type: 'plToggle', id: pl.id, video: v.id })}
              />
              <div className="plitem__move">
                <button type="button" className="icon-btn" aria-label="Move up" disabled={i === 0} onClick={() => dispatch({ type: 'plMove', id: pl.id, video: v.id, dir: -1 })}><ArrowUp size={18} /></button>
                <button type="button" className="icon-btn" aria-label="Move down" disabled={i === list.length - 1} onClick={() => dispatch({ type: 'plMove', id: pl.id, video: v.id, dir: 1 })}><ArrowDown size={18} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
