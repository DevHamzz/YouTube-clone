import { ratio, useProgress } from '../utils/progress'

// Red "how far you got" strip along the bottom of a thumbnail.
export default function ProgressBar({ id }) {
  const p = useProgress(id)
  const r = ratio(p)
  if (!r) return null
  return (
    <span className="vprog" role="progressbar" aria-label="Watched" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(r * 100)}>
      <i style={{ width: `${Math.max(3, r * 100)}%` }} />
    </span>
  )
}
