import { useEffect, useRef, useState } from 'react'
import { Moon } from 'lucide-react'
import { playerBus } from '../player/bus'
import { useToast } from '../store/ToastContext'

const OPTIONS = [0, 15, 30, 45, 60]

// Pauses whatever is playing after the chosen number of minutes.
export default function SleepTimer() {
  const toast = useToast()
  const [mins, setMins] = useState(0)
  const [left, setLeft] = useState(0)
  const endAt = useRef(0)

  useEffect(() => {
    if (!mins) return setLeft(0)
    endAt.current = Date.now() + mins * 60000
    setLeft(mins * 60)
    const t = setInterval(() => {
      const s = Math.round((endAt.current - Date.now()) / 1000)
      if (s <= 0) {
        clearInterval(t)
        playerBus.pause()
        setMins(0)
        toast('Sleep timer finished — paused')
      } else setLeft(s)
    }, 1000)
    return () => clearInterval(t)
  }, [mins, toast])

  return (
    <label className="sleeptimer keycap keycap--paper">
      <Moon size={18} aria-hidden="true" />
      <span className="sleeptimer__txt">{mins ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Sleep'}</span>
      <select value={mins} onChange={(e) => setMins(Number(e.target.value))} aria-label="Sleep timer">
        {OPTIONS.map((m) => <option key={m} value={m}>{m ? `Pause in ${m} min` : 'Timer off'}</option>)}
      </select>
    </label>
  )
}
