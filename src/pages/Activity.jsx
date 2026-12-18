import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import { getChannel } from '../data'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { clearActivity, dayKey, useActivity } from '../utils/activity'
import { useDocumentTitle } from '../utils/hooks'

const fmt = (s) => {
  if (s > 0 && s < 30) return '<1 min'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${m % 60} min`
}

export default function Activity() {
  useDocumentTitle('Your activity')
  const toast = useToast()
  const { state } = useStore()
  const a = useActivity()

  const week = useMemo(() => {
    const out = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      out.push({ k: dayKey(d), label: d.toLocaleDateString(undefined, { weekday: 'short' }), s: a.days[dayKey(d)] || 0 })
    }
    return out
  }, [a])
  const weekTotal = week.reduce((n, d) => n + d.s, 0)
  const max = Math.max(60, ...week.map((d) => d.s))
  const top = useMemo(
    () => Object.entries(a.channels).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([id, s]) => ({ id, s, ch: getChannel(id) })),
    [a],
  )
  const topMax = top[0]?.s || 1
  const empty = !a.total

  return (
    <div className="listpage activity">
      <h1 className="page-title">Your activity</h1>
      <p className="comments__note">Calculated on this device from the videos you play. Nothing is sent anywhere.</p>

      {empty ? (
        <EmptyState title="No watch time yet" text="Play a video for a little while and your stats will show up here." />
      ) : (
        <>
          <div className="actstats">
            <div className="panel actstat"><small>This week</small><strong>{fmt(weekTotal)}</strong></div>
            <div className="panel actstat"><small>All time</small><strong>{fmt(a.total)}</strong></div>
            <div className="panel actstat"><small>Videos in history</small><strong>{state.history.length}</strong></div>
          </div>

          <section className="panel actsec" aria-label="Watch time per day">
            <h2>Last 7 days</h2>
            <div className="actbars">
              {week.map((d) => (
                <div key={d.k} className="actbar" title={`${d.label}: ${fmt(d.s)}`}>
                  <span className="actbar__val">{d.s ? fmt(d.s) : ''}</span>
                  <span className="actbar__col"><i style={{ height: `${Math.max(d.s ? 6 : 0, (d.s / max) * 100)}%` }} /></span>
                  <span className="actbar__lbl">{d.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel actsec" aria-label="Top channels">
            <h2>Most watched channels</h2>
            <ol className="actrank">
              {top.map((t) => (
                <li key={t.id}>
                  <Link to={`/channel/${t.id}`}>{t.ch?.name || 'Channel'}</Link>
                  <span className="actrank__bar"><i style={{ width: `${(t.s / topMax) * 100}%` }} /></span>
                  <small>{fmt(t.s)}</small>
                </li>
              ))}
            </ol>
          </section>

          <button type="button" className="keycap keycap--paper keycap--sm" onClick={() => (clearActivity(), toast('Activity cleared'))}>Clear activity</button>
        </>
      )}
    </div>
  )
}
