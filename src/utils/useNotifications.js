import { useMemo } from 'react'
import { getChannel } from '../data'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchUploadNotifs, isYtChannel } from '../api/service'
import { useAsync } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { timeAgo } from './format'

// Demo notifications, only shown when there is no YouTube key (so they're never mistaken for real ones).
export const DEMO_NOTIFS = [
  { id: 'n1', ch: 'lagosreel', text: 'Lagos Reel House uploaded: My Village Wedding', when: '2 hours ago', to: '/watch?v=v26' },
  { id: 'n2', ch: 'skitfactory', text: 'Skit Factory 9ja uploaded: Detty December Plans vs Reality', when: '5 hours ago', to: '/watch?v=v50' },
  { id: 'n3', ch: 'afrobeatsnow', text: 'Afro Pulse is live now: Studio Sessions', when: '1 day ago', to: '/watch?v=v33' },
  { id: 'n4', ch: 'noorreminders', text: 'Noor Reminders uploaded: Morning Adhkar and Dua for Peace', when: '2 days ago', to: '/watch?v=v42' },
  { id: 'n5', ch: 'codeme', text: 'Code With Me uploaded: Learn HTML in 1 Hour', when: '3 days ago', to: '/watch?v=v01' },
]

/** { items, loading, live } — real upload alerts for subscribed YouTube channels. */
export function useNotifications() {
  const { state } = useStore()
  const quota = useQuota()
  const live = HAS_KEY && !quota.blocked
  const ytSubs = useMemo(() => state.subs.filter(isYtChannel), [state.subs])
  const key = ytSubs.join(',')
  const r = useAsync(() => fetchUploadNotifs(ytSubs), [key, live], live && ytSubs.length > 0)

  const items = useMemo(() => {
    if (!live) return DEMO_NOTIFS.filter((n) => state.subs.includes(n.ch))
    return (r.data || [])
      .filter((v) => !state.hidden.includes(v.id))
      .map((v) => ({
        id: `v:${v.id}`,
        ch: v.channel,
        text: `${getChannel(v.channel)?.name || 'A channel'} uploaded: ${v.title}`,
        when: timeAgo(v.days),
        to: `/watch?v=${v.id}`,
      }))
  }, [live, r.data, state.subs, state.hidden])

  return { items, loading: live && ytSubs.length > 0 && r.loading, live, hasYtSubs: ytSubs.length > 0 }
}
