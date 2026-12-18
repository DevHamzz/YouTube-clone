import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Pencil, Trash2, Upload } from 'lucide-react'
import EmptyState from '../components/EmptyState'
import { useToast } from '../store/ToastContext'
import { downloadFile, formatDuration } from '../utils/format'
import { useDocumentTitle } from '../utils/hooks'
import { addLocalVideo, getLocalRecord, removeLocalVideo, renameLocalVideo, sizeLabel, useLocalVideos, MAX_BYTES } from '../utils/localVideos'

export default function Uploads() {
  useDocumentTitle('Your videos')
  const toast = useToast()
  const { items, loading, error } = useLocalVideos()
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)

  const add = async (files) => {
    const list = [...files]
    if (!list.length) return
    setBusy(true)
    for (const f of list) {
      try {
        await addLocalVideo(f)
        toast(`Added “${f.name}”`)
      } catch (e) {
        toast(e.message || 'Could not add that file')
      }
    }
    setBusy(false)
    if (input.current) input.current.value = ''
  }

  const save = async (it) => {
    const rec = await getLocalRecord(it.id)
    if (!rec) return toast('That video is no longer stored')
    const url = URL.createObjectURL(rec.blob)
    const ok = await downloadFile(url, it.filename || `${it.title}.mp4`)
    setTimeout(() => URL.revokeObjectURL(url), 15000)
    toast(ok ? 'Saved to your downloads' : 'Could not download this video')
  }

  return (
    <div className="listpage">
      <h1 className="page-title">Your videos</h1>
      <div
        className={`dropzone panel ${drag ? 'is-over' : ''}`}
        onDragOver={(e) => (e.preventDefault(), setDrag(true))}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => (e.preventDefault(), setDrag(false), add(e.dataTransfer.files))}
      >
        <Upload size={30} aria-hidden="true" />
        <div>
          <strong>Add videos from this device</strong>
          <p>Drop video files here or choose them. They stay in this browser (up to {sizeLabel(MAX_BYTES)} each) — nothing is uploaded to a server.</p>
        </div>
        <button type="button" className="keycap keycap--red" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Adding…' : 'Choose videos'}
        </button>
        <input ref={input} type="file" accept="video/*" multiple hidden onChange={(e) => add(e.target.files)} />
      </div>

      {error && <p className="comments__note">Your browser blocked local storage, so videos can’t be kept here.</p>}
      {!loading && !items.length && !error && (
        <EmptyState title="No videos yet" text="Add a video above, then play it or download it again any time." />
      )}
      <ul className="uplist">
        {items.map((it) => (
          <li key={it.id} className="uplist__item panel">
            <Link to={`/watch?v=${it.id}`} className="vthumb uplist__thumb" aria-label={`Play ${it.title}`}>
              {it.thumb ? <img src={it.thumb} alt="" /> : <span className="uplist__nothumb" />}
              <span className="badge badge--time">{formatDuration(it.duration)}</span>
            </Link>
            <div className="uplist__body">
              <Link to={`/watch?v=${it.id}`}><strong className="clamp-2">{it.title}</strong></Link>
              <small>{sizeLabel(it.size)} • added {new Date(it.created).toLocaleDateString()}</small>
            </div>
            <div className="uplist__actions">
              <button type="button" className="keycap keycap--blue keycap--sm" onClick={() => save(it)}><Download size={16} /> Download</button>
              <button
                type="button"
                className="keycap keycap--paper keycap--sm keycap--icon"
                aria-label={`Rename ${it.title}`}
                onClick={async () => {
                  const t = window.prompt('Video title', it.title)
                  if (t && t.trim()) await renameLocalVideo(it.id, t)
                }}
              >
                <Pencil size={16} />
              </button>
              <button
                type="button"
                className="keycap keycap--paper keycap--sm keycap--icon"
                aria-label={`Delete ${it.title}`}
                onClick={async () => {
                  if (!window.confirm(`Delete “${it.title}” from this browser?`)) return
                  await removeLocalVideo(it.id)
                  toast('Deleted')
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
