import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Share2, X } from 'lucide-react'
import { useToast } from '../store/ToastContext'
import { absoluteUrl, copyText, formatDuration } from '../utils/format'

const Ctx = createContext({ openShare: () => {} })
export const useShare = () => useContext(Ctx)

// Share dialog: the link, plus "Start at 2:35" so the link opens at that moment.
function ShareDialog({ video, time, onClose }) {
  const toast = useToast()
  const box = useRef(null)
  const sec = Math.floor(time || 0)
  const canStart = sec >= 5
  const [start, setStart] = useState(false)
  const url = useMemo(() => absoluteUrl(`/watch?v=${video.id}${start && canStart ? `&t=${sec}` : ''}`), [video.id, start, canStart, sec])
  const canNative = typeof navigator !== 'undefined' && !!navigator.share

  useEffect(() => {
    const opener = document.activeElement
    box.current?.querySelector('button.keycap')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') return onClose()
      if (e.key !== 'Tab') return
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

  const copy = async () => {
    const ok = await copyText(url)
    toast(ok ? 'Link copied to clipboard' : 'Could not copy the link')
    if (ok) onClose()
  }

  return (
    <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal__box panel" role="dialog" aria-modal="true" aria-label="Share video" ref={box}>
        <header className="modal__head">
          <strong>Share</strong>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </header>
        <p className="modal__sub clamp-1">{video.title}</p>
        <input className="sharebox" readOnly value={url} aria-label="Video link" onFocus={(e) => e.target.select()} />
        {canStart && (
          <label className="sharestart">
            <input type="checkbox" checked={start} onChange={(e) => setStart(e.target.checked)} />
            <span>Start at {formatDuration(sec)}</span>
          </label>
        )}
        <div className="sharebtns">
          <button type="button" className="keycap keycap--red keycap--sm" onClick={copy}><Copy size={16} /> Copy link</button>
          {canNative && (
            <button
              type="button"
              className="keycap keycap--paper keycap--sm"
              onClick={() => navigator.share({ title: video.title, url }).then(onClose).catch(() => {})}
            >
              <Share2 size={16} /> Share…
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function ShareProvider({ children }) {
  const [open, setOpen] = useState(null)
  const openShare = useCallback((video, opts = {}) => setOpen({ video, time: opts.time || 0 }), [])
  const close = useCallback(() => setOpen(null), [])
  const value = useMemo(() => ({ openShare }), [openShare])
  return (
    <Ctx.Provider value={value}>
      {children}
      {open && <ShareDialog video={open.video} time={open.time} onClose={close} />}
    </Ctx.Provider>
  )
}
