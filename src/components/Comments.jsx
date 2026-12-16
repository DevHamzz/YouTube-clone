import { useMemo, useState } from 'react'
import { CornerDownRight, ThumbsDown, ThumbsUp } from 'lucide-react'
import Avatar from './Avatar'
import { seedComments } from '../data/comments'
import { HAS_KEY } from '../api/config'
import { useQuota } from '../api/quota'
import { fetchComments } from '../api/service'
import { useAsync } from '../api/hooks'
import { useStore } from '../store/StoreContext'
import { compact, timeAgo } from '../utils/format'
import { hash } from '../utils/random'

const COLORS = ['#B3171F', '#E3A400', '#12388F', '#0F5A3A', '#1B1B24']
const colorFor = (name) => COLORS[hash(name) % COLORS.length]

function ago(c) {
  if (c.ts) {
    const mins = Math.floor((Date.now() - c.ts) / 60000)
    if (mins < 1) return 'Just now'
    if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`
    return timeAgo(mins / 1440)
  }
  return timeAgo(c.ago)
}

function Composer({ placeholder, onSubmit, onCancel, autoFocus, submitLabel = 'Comment', alwaysOpen = false }) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(alwaysOpen)
  const submit = (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    onSubmit(t)
    setText('')
    if (!alwaysOpen) setOpen(false)
  }
  return (
    <form className="composer" onSubmit={submit}>
      <Avatar name="You" color="#12388F" size={alwaysOpen ? 32 : 44} />
      <div className="composer__main">
        <input
          className="composer__input"
          value={text}
          autoFocus={autoFocus}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setOpen(true)}
        />
        {open && (
          <div className="composer__actions">
            <button
              type="button"
              className="keycap keycap--paper keycap--sm"
              onClick={() => {
                setText('')
                setOpen(false)
                onCancel?.()
              }}
            >
              Cancel
            </button>
            <button type="submit" className="keycap keycap--blue keycap--sm" disabled={!text.trim()}>
              {submitLabel}
            </button>
          </div>
        )}
      </div>
    </form>
  )
}

function Comment({ c, isReply = false }) {
  const { state, dispatch } = useStore()
  const [replying, setReplying] = useState(false)
  const [showReplies, setShowReplies] = useState(false)
  const liked = !!state.commentLikes[c.id]
  const replies = state.replies[c.id] || []
  const handle = c.remote ? c.user : '@' + c.user.replace(/\s+/g, '').replace(/\./g, '')

  return (
    <li className={`comment ${isReply ? 'comment--reply' : ''}`}>
      <Avatar name={c.user} src={c.avatar} color={c.user === 'You' ? '#12388F' : colorFor(c.user)} size={isReply ? 32 : 44} />
      <div className="comment__body">
        <p className="comment__head">
          <strong>{handle}</strong>
          <span>{ago(c)}</span>
        </p>
        <p className="comment__text">{c.text}</p>
        <div className="comment__actions">
          <button
            type="button"
            className="keycap keycap--paper keycap--sm"
            aria-pressed={liked}
            aria-label={liked ? 'Remove like' : 'Like comment'}
            onClick={() => dispatch({ type: 'commentLike', id: c.id })}
          >
            <ThumbsUp size={15} />
            {c.likes + (liked ? 1 : 0) > 0 && <span>{compact(c.likes + (liked ? 1 : 0))}</span>}
          </button>
          <button type="button" className="keycap keycap--paper keycap--sm keycap--icon" aria-label="Dislike comment">
            <ThumbsDown size={15} />
          </button>
          {!isReply && (
            <button type="button" className="keycap keycap--paper keycap--sm" onClick={() => setReplying((r) => !r)}>
              Reply
            </button>
          )}
        </div>

        {replying && (
          <Composer
            autoFocus
            alwaysOpen
            placeholder="Add a reply…"
            submitLabel="Reply"
            onCancel={() => setReplying(false)}
            onSubmit={(text) => {
              dispatch({ type: 'reply', parentId: c.id, reply: { id: `r-${Date.now()}`, user: 'You', text, likes: 0, ts: Date.now() } })
              setReplying(false)
              setShowReplies(true)
            }}
          />
        )}

        {replies.length > 0 && (
          <>
            <button type="button" className="link-btn comment__toggle" onClick={() => setShowReplies((s) => !s)}>
              <CornerDownRight size={16} />
              {showReplies ? 'Hide' : 'Show'} {replies.length} repl{replies.length === 1 ? 'y' : 'ies'}
            </button>
            {showReplies && (
              <ul className="comment__replies">
                {replies.map((r) => (
                  <Comment key={r.id} c={r} isReply />
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </li>
  )
}

export default function Comments({ video }) {
  const videoId = video.id
  const { state, dispatch } = useStore()
  const quota = useQuota()
  const [sort, setSort] = useState('top')
  const mine = state.comments[videoId] || []

  // Real YouTube videos load real comments (1 API unit, cached); demo videos use seeded ones.
  const remote = !!video.yt && HAS_KEY && !quota.blocked
  const rc = useAsync(() => fetchComments(videoId, sort === 'new' ? 'time' : 'relevance'), [videoId, sort], remote)
  const seeded = useMemo(() => (video.yt ? [] : seedComments(videoId)), [video.yt, videoId])

  const ordered = useMemo(() => {
    const base = video.yt
      ? sort === 'liked'
        ? [...(rc.data?.items || [])].sort((a, b) => b.likes - a.likes)
        : rc.data?.items || []
      : [...seeded].sort((a, b) => (sort === 'new' ? a.ago - b.ago : b.likes - a.likes))
    return [...mine, ...base]
  }, [mine, seeded, sort, video.yt, rc.data])

  const total = video.yt && video.commentCount != null ? video.commentCount + mine.length : ordered.length
  const disabled = video.yt && rc.data?.disabled

  return (
    <section className="comments" aria-label="Comments">
      <div className="comments__head">
        <h2>{disabled ? 'Comments' : `${compact(total)} Comments`}</h2>
        <div className="comments__sort" role="group" aria-label="Sort comments">
          <button type="button" className="keycap keycap--paper keycap--sm keycap--round chip" aria-pressed={sort === 'top'} onClick={() => setSort('top')}>
            Top
          </button>
          <button type="button" className="keycap keycap--paper keycap--sm keycap--round chip" aria-pressed={sort === 'new'} onClick={() => setSort('new')}>
            Newest
          </button>
          <button type="button" className="keycap keycap--paper keycap--sm keycap--round chip" aria-pressed={sort === 'liked'} onClick={() => setSort('liked')}>
            Most liked
          </button>
        </div>
      </div>

      {disabled ? (
        <p className="comments__note">Comments are turned off for this video.</p>
      ) : (
        <Composer
          placeholder="Add a comment…"
          onSubmit={(text) =>
            dispatch({ type: 'comment', videoId, comment: { id: `u-${Date.now()}`, user: 'You', text, likes: 0, ts: Date.now() } })
          }
        />
      )}

      {remote && rc.loading && <p className="comments__note">Loading comments…</p>}
      {remote && rc.error && <p className="comments__note">Couldn't load comments from YouTube right now.</p>}

      <ul className="comments__list">
        {ordered.map((c) => (
          <Comment key={c.id} c={c} />
        ))}
      </ul>
    </section>
  )
}
