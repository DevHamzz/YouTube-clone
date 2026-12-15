import { describeProblem } from '../api/client'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'

// A small status plate shown whenever the app is not serving live YouTube data.
export default function ApiNotice({ error }) {
  const q = useQuota()
  const p = describeProblem({ hasKey: HAS_KEY, blocked: q.blocked, error })
  if (!p) return null
  return (
    <aside className="notice panel" role="status">
      <i className="led led--yellow is-on" aria-hidden="true" />
      <p>
        <strong>{p.title}</strong>
        <span>{p.text}</span>
      </p>
    </aside>
  )
}
