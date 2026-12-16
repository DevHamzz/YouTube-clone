import { RotateCcw, X } from 'lucide-react'
import Switch from './Switch'

// "Your feed" control plate: shows what the algorithm learned from your searches,
// lets you drop a topic, reset everything, or switch personalisation off.
export default function InterestPlate({ topics, enabled, onToggle, onForget, onReset }) {
  if (!topics.length && enabled) return null
  const max = Math.max(1, ...topics.map((t) => t.score))
  return (
    <section className="interests panel" aria-label="Your feed interests">
      <div className="interests__head">
        <strong className="interests__title">Tuned to you</strong>
        <span className="interests__sub">
          {enabled ? 'Built from what you search most — recent searches count more.' : 'Personalisation is off. Showing the standard feed.'}
        </span>
        <span className="interests__switch">
          <Switch checked={enabled} onChange={onToggle} label="Personalise my feed" />
        </span>
      </div>
      {enabled && (
        <div className="interests__row">
          <ul className="interests__list">
            {topics.slice(0, 6).map((t, i) => (
              <li key={t.key} className="interest" data-hot={i < 3 ? 'true' : undefined}>
                <span className="interest__name">{t.q}</span>
                <span className="interest__count" title={`${t.count} search${t.count === 1 ? '' : 'es'}`}>×{t.count}</span>
                <span className="interest__bar" aria-hidden="true">
                  <span style={{ width: `${Math.max(12, (t.score / max) * 100)}%` }} />
                </span>
                <button type="button" className="interest__rm" aria-label={`Forget “${t.q}”`} onClick={() => onForget(t.key)}>
                  <X size={13} />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="keycap keycap--sm" onClick={onReset}>
            <RotateCcw size={14} /> Reset
          </button>
        </div>
      )}
    </section>
  )
}
