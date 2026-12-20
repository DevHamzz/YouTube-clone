import { useState } from 'react'
import { X } from 'lucide-react'
import { describeProblem } from '../api/client'
import { HAS_KEY, KEY_STATE } from '../api/config'
import { useQuota } from '../api/quota'

const SEEN = 'neotube:notice-dismissed'
const isDismissed = () => {
  try {
    return sessionStorage.getItem(SEEN) === '1'
  } catch {
    return false
  }
}

// A slim, dismissible status line shown when the app is not serving live YouTube data.
// Technical hints for the site owner only appear in development or with ?debug in the URL.
export default function ApiNotice({ error }) {
  const q = useQuota()
  const [gone, setGone] = useState(isDismissed)
  const p = describeProblem({ hasKey: HAS_KEY, keyState: KEY_STATE, blocked: q.blocked, error })
  if (!p || gone) return null
  const showHint = p.hint && (import.meta.env.DEV || /[?&]debug\b/.test(window.location.search))
  return (
    <aside className="notice notice--slim panel" role="status">
      <i className="led led--yellow is-on" aria-hidden="true" />
      <p>
        <strong>{p.title}</strong>
        <span>{p.text}</span>
        {showHint && <span className="notice__hint">{p.hint}</span>}
      </p>
      <button
        type="button"
        className="notice__close"
        aria-label="Dismiss"
        onClick={() => {
          try {
            sessionStorage.setItem(SEEN, '1')
          } catch {
            /* ignore */
          }
          setGone(true)
        }}
      >
        <X size={16} />
      </button>
    </aside>
  )
}
