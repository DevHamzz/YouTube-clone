import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Clock, ListVideo, Plus, X } from 'lucide-react'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'

const Ctx = createContext({ openSave: () => {} })
export const useSaveDialog = () => useContext(Ctx)

const newId = () => 'pl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)

// "Save to…" dialog: Watch later + every playlist as checkboxes, plus "New playlist".
function SaveDialog({ video, onClose }) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const box = useRef(null)
  const playlists = state.playlists || []

  useEffect(() => {
    const opener = document.activeElement
    box.current?.querySelector('input')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') return onClose()
      if (e.key !== 'Tab') return
      // keep Tab inside the dialog
      const f = [...box.current.querySelectorAll('button, input, [href]')].filter((el) => !el.disabled)
      if (!f.length) return
      const first = f[0]
      const last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus())
      else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus())
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [onClose])

  const create = (e) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    dispatch({ type: 'plCreate', id: newId(), name: n, video: video.id })
    toast(`Saved to “${n}”`)
    setName('')
    setCreating(false)
  }

  return (
    <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal__box panel" role="dialog" aria-modal="true" aria-label="Save video to…" ref={box}>
        <header className="modal__head">
          <strong>Save to…</strong>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </header>
        <p className="modal__sub clamp-1">{video.title}</p>
        <ul className="savelist">
          <li>
            <label>
              <input
                type="checkbox"
                checked={state.watchLater.includes(video.id)}
                onChange={() => {
                  dispatch({ type: 'later', id: video.id })
                  toast(state.watchLater.includes(video.id) ? 'Removed from Watch later' : 'Saved to Watch later')
                }}
              />
              <Clock size={18} /> <span>Watch later</span>
            </label>
          </li>
          {playlists.map((pl) => {
            const on = pl.videos.includes(video.id)
            return (
              <li key={pl.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => {
                      dispatch({ type: 'plToggle', id: pl.id, video: video.id })
                      toast(on ? `Removed from “${pl.name}”` : `Saved to “${pl.name}”`)
                    }}
                  />
                  <ListVideo size={18} /> <span className="clamp-1">{pl.name}</span>
                  <small>{pl.videos.length}</small>
                </label>
              </li>
            )
          })}
        </ul>
        {creating ? (
          <form className="newpl" onSubmit={create}>
            <input
              autoFocus
              className="field"
              value={name}
              maxLength={60}
              placeholder="Playlist name"
              aria-label="Playlist name"
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className="keycap keycap--red keycap--sm" disabled={!name.trim()}>Create</button>
          </form>
        ) : (
          <button type="button" className="keycap keycap--paper keycap--sm newpl__open" onClick={() => setCreating(true)}>
            <Plus size={16} /> New playlist
          </button>
        )}
      </div>
    </div>
  )
}

export function SaveDialogProvider({ children }) {
  const [video, setVideo] = useState(null)
  const openSave = useCallback((v) => setVideo(v), [])
  const close = useCallback(() => setVideo(null), [])
  const value = useMemo(() => ({ openSave }), [openSave])
  return (
    <Ctx.Provider value={value}>
      {children}
      {video && <SaveDialog video={video} onClose={close} />}
    </Ctx.Provider>
  )
}
