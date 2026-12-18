import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Keeps <head> in step with the page being shown: title-adjacent description, canonical URL,
// robots (noindex for personal pages), Open Graph / Twitter text, and video structured data.
const SITE = 'NeuTube'
const DEFAULT_DESC =
  "NeuTube is a bold, tactile video app: browse real YouTube videos and Shorts, search with filters, build playlists, queue what's next and install it on your phone."

const ROUTES = {
  '/': { title: 'NeuTube — Watch, search and save videos', desc: DEFAULT_DESC },
  '/shorts': { title: 'Shorts', desc: 'Swipe through short vertical videos in NeuTube.' },
  '/trending': { title: 'Trending', desc: 'See what is trending right now: music, gaming, sports, learning and live videos.' },
  '/results': { title: 'Search', desc: 'Search videos, channels and playlists.', noindex: true },
  '/subscriptions': { noindex: true },
  '/library': { noindex: true },
  '/history': { noindex: true },
  '/watch-later': { noindex: true },
  '/liked': { noindex: true },
  '/uploads': { noindex: true },
  '/activity': { noindex: true },
  '/settings': { noindex: true },
}

function meta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.append(el)
  }
  el.setAttribute('content', content)
}
function link(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`)
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.append(el)
  }
  el.setAttribute('href', href)
}

export function applySeo({ title, desc, url, noindex, image }) {
  const d = (desc || DEFAULT_DESC).replace(/\s+/g, ' ').trim().slice(0, 300)
  meta('name', 'description', d)
  meta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1')
  link('canonical', url)
  meta('property', 'og:url', url)
  if (title) {
    meta('property', 'og:title', title)
    meta('name', 'twitter:title', title)
  }
  meta('property', 'og:description', d)
  meta('name', 'twitter:description', d)
  if (image) {
    meta('property', 'og:image', image)
    meta('name', 'twitter:image', image)
  }
}

// Route-level defaults (the watch page and channel pages refine these themselves).
export function RouteSeo() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    const origin = window.location.origin
    const base = pathname.replace(/\/+$/, '') || '/'
    const r = ROUTES[base]
    const isPrivate = base.startsWith('/playlist/')
    if (base === '/watch' || base.startsWith('/channel/')) return // handled by the page
    const tab = base === '/trending' ? new URLSearchParams(search).get('tab') : null
    if (base === '/') document.title = ROUTES['/'].title
    applySeo({
      title: r?.title || (r || isPrivate ? SITE : 'Page not found — NeuTube'),
      desc: r?.desc,
      url: origin + (base === '/' ? '/' : base) + (tab ? `?tab=${encodeURIComponent(tab)}` : ''),
      noindex: isPrivate || !!r?.noindex || !r,
    })
  }, [pathname, search])
  return null
}

const iso = (sec) => {
  const s = Math.max(0, Math.round(sec || 0))
  return `PT${Math.floor(s / 3600)}H${Math.floor((s % 3600) / 60)}M${s % 60}S`
}

// Watch page: description, canonical and VideoObject structured data for real YouTube videos.
export function useVideoSeo(video) {
  useEffect(() => {
    if (!video) return
    const origin = window.location.origin
    if (video.local) return applySeo({ title: `${video.title} — NeuTube`, url: `${origin}/uploads`, noindex: true })
    const url = `${origin}/watch?v=${encodeURIComponent(video.id)}`
    const desc = video.description || `Watch “${video.title}” on NeuTube.`
    applySeo({ title: `${video.title} — NeuTube`, desc, url, image: video.thumb || undefined })
    let tag = null
    if (video.yt && !video.live) {
      tag = document.createElement('script')
      tag.type = 'application/ld+json'
      tag.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'VideoObject',
        name: video.title,
        description: desc.slice(0, 500),
        thumbnailUrl: video.thumb ? [video.thumb] : undefined,
        uploadDate: new Date(Date.now() - (video.days || 0) * 86400000).toISOString(),
        duration: video.duration ? iso(video.duration) : undefined,
        embedUrl: `https://www.youtube.com/embed/${video.id}`,
        interactionStatistic: video.views
          ? { '@type': 'InteractionCounter', interactionType: { '@type': 'WatchAction' }, userInteractionCount: video.views }
          : undefined,
      }).replace(/</g, '\\u003c')
      document.head.append(tag)
    }
    return () => tag?.remove()
  }, [video])
}

// Channel pages: name + about text as description.
export function useChannelSeo(ch) {
  useEffect(() => {
    if (!ch) return
    applySeo({
      title: `${ch.name} — NeuTube`,
      desc: ch.about || `Videos from ${ch.name} on NeuTube.`,
      url: `${window.location.origin}/channel/${encodeURIComponent(ch.id)}`,
      image: ch.avatar && /^https?:/.test(ch.avatar) ? ch.avatar : undefined,
    })
  }, [ch])
}
