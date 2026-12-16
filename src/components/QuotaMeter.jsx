import { DAILY_QUOTA, HAS_KEY, KEY_STATE } from '../api/config'
import { useQuota } from '../api/quota'

// LED-segment gauge showing the estimated YouTube API units used today.
export default function QuotaMeter() {
  const q = useQuota()
  if (!HAS_KEY) {
    return (
      <div className="quota">
        <div className="quota__row">
          <i className="led" aria-hidden="true" />
          <strong>Demo mode</strong>
        </div>
        <small>
          {KEY_STATE === 'malformed' ? 'API key looks malformed' : 'No API key in this build'} — using the built-in catalogue.
        </small>
      </div>
    )
  }
  const pct = Math.min(100, (q.used / DAILY_QUOTA) * 100)
  const level = q.blocked || pct >= 85 ? 'high' : pct >= 60 ? 'mid' : 'low'
  return (
    <div className="quota" data-level={level}>
      <div className="quota__row">
        <i className={`led ${level === 'high' ? 'led--red' : level === 'mid' ? 'led--yellow' : 'led--green'} is-on`} aria-hidden="true" />
        <strong>YouTube API quota</strong>
      </div>
      <div className="quota__bar" role="meter" aria-valuemin={0} aria-valuemax={DAILY_QUOTA} aria-valuenow={q.used} aria-label="Estimated API units used today">
        <span style={{ width: `${pct}%` }} />
      </div>
      <small>
        ≈{q.used.toLocaleString()} / {DAILY_QUOTA.toLocaleString()} units today{q.blocked ? ' · limit reached' : ''}
      </small>
    </div>
  )
}
