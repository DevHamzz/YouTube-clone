import { playerBus } from '../player/bus'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Maximize, Minimize, Pause, PictureInPicture2, Play, RectangleHorizontal, RotateCcw, RotateCw, Volume1, Volume2, VolumeX,
} from 'lucide-react'
import Knob from './Knob'
import Thumbnail from './Thumbnail'
import { formatDuration } from '../utils/format'
import { saveProgress } from '../utils/progress'
import { addWatch } from '../utils/activity'
import { useStore } from '../store/StoreContext'

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2]
const clamp = (n, a, b) => Math.max(a, Math.min(b, n))

function loadVolume() {
  try {
    const s = localStorage.getItem('neotube:volume')
    return s == null ? 0.7 : clamp(Number(s), 0, 1)
  } catch {
    return 0.7
  }
}

// A hardware-style player: bezel, screws, glass screen, brushed-metal control deck.
// Mount with `key={video.id}` so all state resets when the video changes.
export default function Player({ video, theater, onTheater, onEnded, autoplay, start = 0 }) {
  const { state } = useStore()
  const lastSave = useRef(0)
  const deckRef = useRef(null)
  const vRef = useRef(null)
  const hoverRef = useRef(false)
  const osdTimer = useRef(null)

  const [playing, setPlaying] = useState(false)
  const [cur, setCur] = useState(0)
  const [dur, setDur] = useState(0)
  const [vol, setVol] = useState(loadVolume)
  const [muted, setMuted] = useState(false)
  const [rate, setRate] = useState(() => Number(state.prefs?.speed) || 1)
  const [ready, setReady] = useState(false)
  const [buffering, setBuffering] = useState(false)
  const [failed, setFailed] = useState(false)
  const [fs, setFs] = useState(false)
  const [osd, setOsd] = useState(null)

  const flash = useCallback((text) => {
    setOsd({ text, key: Date.now() })
    clearTimeout(osdTimer.current)
    osdTimer.current = setTimeout(() => setOsd(null), 800)
  }, [])

  useEffect(() => () => clearTimeout(osdTimer.current), [])

  useEffect(() => {
    const v = vRef.current
    if (!v) return
    v.volume = vol
    v.muted = muted
    try {
      localStorage.setItem('neotube:volume', String(vol))
    } catch {
      /* ignore */
    }
  }, [vol, muted])

  useEffect(
    () => () => {
      const v = vRef.current
      if (v && !video.live) saveProgress(video.id, v.currentTime, v.duration)
    },
    [video.id, video.live],
  )

  useEffect(() => {
    if (vRef.current) vRef.current.playbackRate = rate
  }, [rate])

  useEffect(() => {
    if (autoplay && vRef.current) vRef.current.play().catch(() => {})
  }, [autoplay])

  useEffect(() => {
    const onFs = () => setFs(document.fullscreenElement === deckRef.current)
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const toggle = useCallback(() => {
    const v = vRef.current
    if (!v) return
    if (v.paused || v.ended) {
      v.play().catch(() => setPlaying(false))
      flash('PLAY')
    } else {
      v.pause()
      flash('PAUSE')
    }
  }, [flash])

  const seekBy = useCallback(
    (s) => {
      const v = vRef.current
      if (!v || video.live) return
      v.currentTime = clamp(v.currentTime + s, 0, v.duration || 0)
      setCur(v.currentTime)
      flash(`${s > 0 ? '+' : ''}${s}s`)
    },
    [flash, video.live],
  )

  const seekTo = (t) => {
    const v = vRef.current
    if (!v) return
    v.currentTime = clamp(t, 0, v.duration || 0)
    setCur(v.currentTime)
  }

  useEffect(
    () =>
      playerBus.register({
        seek: (t) => {
          seekTo(t)
          vRef.current?.play().catch(() => {})
        },
        pause: () => vRef.current?.pause(),
        time: () => vRef.current?.currentTime || 0,
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const toggleFs = useCallback(() => {
    const el = deckRef.current
    if (!el) return
    if (document.fullscreenElement) document.exitFullscreen()
    else el.requestFullscreen?.().catch(() => {})
  }, [])

  const changeVol = useCallback(
    (next) => {
      const n = clamp(next, 0, 1)
      setVol(n)
      if (n > 0) setMuted(false)
      flash(`VOL ${Math.round(n * 100)}%`)
    },
    [flash],
  )

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      flash(m ? 'SOUND ON' : 'MUTED')
      return !m
    })
  }, [flash])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const focusedInside = deckRef.current?.contains(document.activeElement)
      const active = hoverRef.current || focusedInside
      const k = e.key.toLowerCase()

      if (k === ' ' && t?.tagName === 'BUTTON') return // let buttons handle space themselves
      if (k === ' ' || k === 'k') {
        e.preventDefault()
        toggle()
      } else if (k === 'j') seekBy(-10)
      else if (k === 'l') seekBy(10)
      else if (k === 'arrowleft') seekBy(-5)
      else if (k === 'arrowright') seekBy(5)
      else if (k === 'arrowup' && active) {
        e.preventDefault()
        changeVol(vol + 0.05)
      } else if (k === 'arrowdown' && active) {
        e.preventDefault()
        changeVol(vol - 0.05)
      } else if (k === 'm') toggleMute()
      else if (k === 'f') toggleFs()
      else if (k === 't') onTheater?.()
      else if (/^[0-9]$/.test(k) && vRef.current?.duration && !video.live) {
        seekTo((Number(k) / 10) * vRef.current.duration)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle, seekBy, changeVol, toggleMute, toggleFs, onTheater, vol, video.live])

  const total = dur || 0
  const pct = total ? (cur / total) * 100 : 0
  const VolIcon = muted || vol === 0 ? VolumeX : vol < 0.5 ? Volume1 : Volume2

  return (
    <section
      ref={deckRef}
      className={`deck ${fs ? 'is-fs' : ''} ${theater ? 'is-theater' : ''}`}
      aria-label="Video player"
      onMouseEnter={() => (hoverRef.current = true)}
      onMouseLeave={() => (hoverRef.current = false)}
    >
      <span className="screw screw--tl" aria-hidden="true" />
      <span className="screw screw--tr" aria-hidden="true" />

      <div className="deck__screen" onClick={toggle} onDoubleClick={toggleFs}>
        <div className={`deck__poster ${ready && !failed ? 'is-hidden' : ''}`}>
          <Thumbnail video={video} />
        </div>

        <video
          ref={vRef}
          className="deck__video"
          src={video.src}
          preload="metadata"
          playsInline
          loop={video.live}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onPlaying={() => {
            setBuffering(false)
            setReady(true)
          }}
          onWaiting={() => setBuffering(true)}
          onCanPlay={() => setBuffering(false)}
          onLoadedData={() => setReady(true)}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            setDur(v.duration || 0)
            if (start > 0 && Number.isFinite(v.duration) && start < v.duration - 2) v.currentTime = start
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget
            setCur(v.currentTime)
            if (!video.live && Date.now() - lastSave.current > 5000) {
              if (lastSave.current && !v.paused) addWatch(video.channel, Math.min(6, (Date.now() - lastSave.current) / 1000))
              lastSave.current = Date.now()
              saveProgress(video.id, v.currentTime, v.duration)
            }
          }}
          onError={() => setFailed(true)}
          onEnded={() => onEnded?.()}
        />

        {failed && (
          <div className="deck__nosignal" role="alert">
            <div className="deck__bars" aria-hidden="true" />
            <p>
              <strong>NO SIGNAL</strong>
              <span>The demo stream could not be loaded. Check your connection.</span>
            </p>
          </div>
        )}

        {buffering && !failed && <div className="deck__spinner" aria-label="Buffering" />}

        {osd && (
          <div className="deck__osd" key={osd.key} aria-hidden="true">
            {osd.text}
          </div>
        )}

        {!playing && !failed && (
          <button
            type="button"
            className="keycap keycap--red keycap--round deck__bigplay"
            aria-label="Play"
            onClick={(e) => {
              e.stopPropagation()
              toggle()
            }}
          >
            <Play size={34} fill="currentColor" />
          </button>
        )}

        <div className="deck__glass" aria-hidden="true" />
        <i className={`led deck__rec ${playing ? 'led--red is-on' : 'led--red'}`} aria-hidden="true" />
        {video.live && <span className="deck__live">LIVE</span>}
      </div>

      <div className="deck__panel">
        <input
          type="range"
          className="scrub"
          aria-label="Seek"
          min={0}
          max={total || 0}
          step={0.1}
          value={Math.min(cur, total || 0)}
          disabled={!total || video.live}
          style={{ '--pct': `${pct}%` }}
          onChange={(e) => seekTo(Number(e.target.value))}
        />

        <div className="deck__row">
          <button
            type="button"
            className="keycap keycap--red keycap--icon"
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={toggle}
          >
            {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
          </button>

          <button type="button" className="keycap keycap--black keycap--sm keycap--icon" aria-label="Back 10 seconds" onClick={() => seekBy(-10)}>
            <RotateCcw size={18} />
          </button>
          <button type="button" className="keycap keycap--black keycap--sm keycap--icon" aria-label="Forward 10 seconds" onClick={() => seekBy(10)}>
            <RotateCw size={18} />
          </button>

          <div className="lcd" aria-live="off">
            {video.live ? (
              <span>● LIVE</span>
            ) : (
              <span>
                {formatDuration(cur)} / {formatDuration(total || video.duration)}
              </span>
            )}
          </div>

          <span className="deck__spacer" />

          <button type="button" className="keycap keycap--black keycap--sm keycap--icon" aria-label={muted ? 'Unmute' : 'Mute'} aria-pressed={muted} onClick={toggleMute}>
            <VolIcon size={18} />
          </button>
          <Knob value={muted ? 0 : vol} onChange={changeVol} label="Volume" />

          <button
            type="button"
            className="keycap keycap--yellow keycap--sm deck__rate"
            aria-label={`Playback speed ${rate}x`}
            onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}
          >
            {rate}×
          </button>

          {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
            <button
              type="button"
              className="keycap keycap--black keycap--sm keycap--icon"
              aria-label="Picture in picture"
              onClick={() =>
                document.pictureInPictureElement
                  ? document.exitPictureInPicture().catch(() => {})
                  : vRef.current?.requestPictureInPicture?.().catch(() => {})
              }
            >
              <PictureInPicture2 size={18} />
            </button>
          )}
          <button
            type="button"
            className="keycap keycap--black keycap--sm keycap--icon deck__theater"
            aria-label="Theater mode"
            aria-pressed={!!theater}
            onClick={onTheater}
          >
            <RectangleHorizontal size={18} />
          </button>
          <button type="button" className="keycap keycap--black keycap--sm keycap--icon" aria-label={fs ? 'Exit full screen' : 'Full screen'} onClick={toggleFs}>
            {fs ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        </div>
      </div>

      <span className="screw screw--bl" aria-hidden="true" />
      <span className="screw screw--br" aria-hidden="true" />
    </section>
  )
}
