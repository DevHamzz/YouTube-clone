import { useEffect, useMemo, useRef } from 'react'
import { ExternalLink, RectangleHorizontal } from 'lucide-react'
import { formatDuration } from '../utils/format'

const ORIGIN = 'https://www.youtube-nocookie.com'

// Real YouTube playback through the official embed iframe, wrapped in the same
// hardware bezel as the demo player. Uses the IFrame API message channel only to
// learn when the video ends (for Autoplay).
export default function YouTubePlayer({ video, theater, onTheater, onEnded, autoplay }) {
  const frame = useRef(null)
  const lastState = useRef(-1)
  const endedCb = useRef(onEnded)
  endedCb.current = onEnded

  const src = useMemo(() => {
    const p = new URLSearchParams({
      autoplay: autoplay ? '1' : '0',
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
      enablejsapi: '1',
      origin: window.location.origin,
    })
    return `${ORIGIN}/embed/${encodeURIComponent(video.id)}?${p}`
  }, [video.id, autoplay])

  useEffect(() => {
    const onMessage = (e) => {
      if (e.source !== frame.current?.contentWindow) return
      let d = e.data
      if (typeof d === 'string') {
        try {
          d = JSON.parse(d)
        } catch {
          return
        }
      }
      const state = d?.event === 'onStateChange' ? d.info : d?.event === 'infoDelivery' ? d.info?.playerState : undefined
      if (typeof state !== 'number') return
      if (state === 0 && lastState.current !== 0) endedCb.current?.()
      lastState.current = state
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const listen = () =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), ORIGIN)

  return (
    <section className={`deck deck--yt ${theater ? 'is-theater' : ''}`} aria-label="Video player">
      <span className="screw screw--tl" aria-hidden="true" />
      <span className="screw screw--tr" aria-hidden="true" />

      <div className="deck__screen deck__screen--yt">
        <iframe
          ref={frame}
          className="deck__frame"
          src={src}
          title={video.title}
          onLoad={listen}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
        <div className="deck__glass deck__glass--light" aria-hidden="true" />
        {video.live && <span className="deck__live">LIVE</span>}
      </div>

      <div className="deck__panel deck__panel--yt">
        <div className="deck__row">
          <div className="lcd">
            <span>▶ YOUTUBE · {video.live ? 'LIVE' : formatDuration(video.duration)}</span>
          </div>
          <span className="deck__spacer" />
          <a
            className="keycap keycap--yellow keycap--sm"
            href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} /> Open on YouTube
          </a>
          <button
            type="button"
            className="keycap keycap--black keycap--sm keycap--icon deck__theater"
            aria-label="Theater mode"
            aria-pressed={!!theater}
            onClick={onTheater}
          >
            <RectangleHorizontal size={18} />
          </button>
        </div>
      </div>

      <span className="screw screw--bl" aria-hidden="true" />
      <span className="screw screw--br" aria-hidden="true" />
    </section>
  )
}
