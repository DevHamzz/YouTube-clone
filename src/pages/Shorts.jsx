import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronUp, MessageCircle, Share2, ThumbsDown, ThumbsUp } from 'lucide-react'
import Art from '../components/Art'
import Avatar from '../components/Avatar'
import { getChannel, shorts } from '../data'
import { useStore } from '../store/StoreContext'
import { useToast } from '../store/ToastContext'
import { absoluteUrl, compact, copyText } from '../utils/format'
import { useDocumentTitle } from '../utils/hooks'

function Short({ item, active }) {
  const ch = getChannel(item.channel)
  const { state, dispatch } = useStore()
  const toast = useToast()
  const liked = state.liked.includes(item.id)
  const disliked = state.disliked.includes(item.id)
  const subbed = state.subs.includes(ch.id)

  return (
    <section className="short" data-id={item.id} aria-label={item.title}>
      <div className="phone">
        <div className="phone__speaker" aria-hidden="true" />
        <div className="phone__screen">
          <Art seed={item.id} title={item.title} W={180} H={320} />
          <div className="phone__glass" aria-hidden="true" />
          <div className="phone__info">
            <Link to={`/channel/${ch.id}`} className="phone__ch">
              <Avatar channel={ch} size={32} />
              <strong>{ch.handle}</strong>
            </Link>
            <button
              type="button"
              className={`keycap keycap--sm ${subbed ? 'keycap--green' : 'keycap--red'}`}
              aria-pressed={subbed}
              onClick={() => {
                dispatch({ type: 'sub', id: ch.id })
                toast(subbed ? `Unsubscribed from ${ch.name}` : `Subscribed to ${ch.name}`)
              }}
            >
              {subbed ? 'Subscribed' : 'Subscribe'}
            </button>
          </div>
          <div className="phone__progress" aria-hidden="true">
            <span className={active ? 'is-running' : ''} key={active ? 'on' : 'off'} />
          </div>
        </div>
      </div>

      <div className="rail">
        <button type="button" className="rail__btn" aria-pressed={liked} aria-label="Like" onClick={() => dispatch({ type: 'like', id: item.id })}>
          <span className="keycap keycap--paper keycap--round keycap--icon"><ThumbsUp size={22} /></span>
          <small>{compact(item.likes + (liked ? 1 : 0))}</small>
        </button>
        <button type="button" className="rail__btn" aria-pressed={disliked} aria-label="Dislike" onClick={() => dispatch({ type: 'dislike', id: item.id })}>
          <span className="keycap keycap--paper keycap--round keycap--icon"><ThumbsDown size={22} /></span>
          <small>Dislike</small>
        </button>
        <button type="button" className="rail__btn" aria-label="Comments" onClick={() => toast('Comments on Shorts are not part of this demo')}>
          <span className="keycap keycap--paper keycap--round keycap--icon"><MessageCircle size={22} /></span>
          <small>{compact(item.comments)}</small>
        </button>
        <button
          type="button"
          className="rail__btn"
          aria-label="Share"
          onClick={async () => toast((await copyText(absoluteUrl('/shorts'))) ? 'Link copied to clipboard' : 'Could not copy the link')}
        >
          <span className="keycap keycap--paper keycap--round keycap--icon"><Share2 size={22} /></span>
          <small>Share</small>
        </button>
      </div>
    </section>
  )
}

export default function Shorts() {
  useDocumentTitle('Shorts')
  const feedRef = useRef(null)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const root = feedRef.current
    if (!root) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const i = shorts.findIndex((s) => s.id === e.target.dataset.id)
            if (i >= 0) setIndex(i)
          }
        })
      },
      { root, threshold: 0.6 },
    )
    root.querySelectorAll('.short').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  const go = (dir) => {
    const next = Math.max(0, Math.min(shorts.length - 1, index + dir))
    feedRef.current?.querySelectorAll('.short')[next]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowDown') (e.preventDefault(), go(1))
      if (e.key === 'ArrowUp') (e.preventDefault(), go(-1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="shorts">
      <div className="shorts__feed" ref={feedRef}>
        {shorts.map((s, i) => <Short key={s.id} item={s} active={i === index} />)}
      </div>
      <div className="shorts__nav">
        <button type="button" className="keycap keycap--black keycap--icon keycap--round" aria-label="Previous Short" disabled={index === 0} onClick={() => go(-1)}>
          <ChevronUp size={22} />
        </button>
        <button type="button" className="keycap keycap--black keycap--icon keycap--round" aria-label="Next Short" disabled={index === shorts.length - 1} onClick={() => go(1)}>
          <ChevronDown size={22} />
        </button>
      </div>
    </div>
  )
}
