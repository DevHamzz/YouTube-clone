# NeuTube

<!-- Renamed from NeoTube. Browser storage keys still start with `neotube:` so existing users keep their history, playlists and cache. -->

A video-streaming web app built with **React 19 + Vite**, styled in **neubrutalism × skeuomorphism**: thick black outlines and hard offset shadows, combined with physical-feeling keycaps, bezels, screws, LCD read-outs and a rotary volume knob.

It started as a plain HTML/CSS/JS exercise ([DevHamzz/YouTube-clone](https://github.com/DevHamzz/YouTube-clone)) and was rebuilt as a full single-page app. It plays **real YouTube videos** through the official `<iframe>` embed and loads feeds, search, channels and comments from the **YouTube Data API v3**, with caching and debouncing so the free daily quota lasts.

> NeuTube is an independent learning project. It is not affiliated with or endorsed by YouTube or Google.

---

## Quick start

```bash
npm install
cp .env.example .env        # then paste your key into .env
npm run dev                 # http://localhost:5173
```

`.env`:

```env
VITE_YOUTUBE_API_KEY=your_key_here
VITE_YOUTUBE_REGION=NG      # region for "most popular" charts (ISO 3166-1 alpha-2)
```

Restart `npm run dev` after editing `.env`; Vite only reads it at start-up.

**No key?** The app still works in **demo mode** with its built-in catalogue (51 videos, 24 channels, 10 Shorts) and a notice explains how to switch on live data. The same fallback kicks in automatically if the key is rejected or the daily quota runs out.

### Scripts

| Command           | What it does                         |
| ----------------- | ------------------------------------ |
| `npm run dev`     | Dev server with hot reload           |
| `npm run build`   | Production build into `dist/`        |
| `npm run preview` | Serve the production build locally   |

---

## Getting a YouTube Data API key

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create (or pick) a project.
2. **APIs & Services → Library →** search for **YouTube Data API v3 → Enable**.
3. **APIs & Services → Credentials → Create credentials → API key.**
4. Paste it into `.env` as `VITE_YOUTUBE_API_KEY`.

### Protect your key (important)

Vite inlines `VITE_*` variables into the JavaScript bundle, so **anyone who opens your site can read the key**. That is normal for browser-side YouTube keys, but you must lock it down:

- In **Credentials → your key → Application restrictions**, choose **Websites (HTTP referrers)** and add `http://localhost:5173/*` plus your production domain (e.g. `https://yourapp.vercel.app/*`).
- Under **API restrictions**, choose **Restrict key → YouTube Data API v3** only.
- `.env` is listed in `.gitignore`; never commit it, never paste the key into issues/chats/screenshots. If a key is ever exposed, **delete it and create a new one**.
- `dist/` also contains the key after a build, so it is git-ignored too. Don't zip and share it.

---

## How the free quota is protected

YouTube gives each project **10,000 units/day** (reset at midnight Pacific Time). A `search` call costs **100 units**; almost everything else costs **1**. NeuTube is built around that:

| Technique | What it does |
| --- | --- |
| **Response cache** (`src/api/cache.js`) | Every API response is cached in memory *and* `localStorage` with a per-endpoint TTL: feeds 30 min, search 60 min, videos 60 min, uploads 30 min, comments 15 min, channels 24 h. A fresh cache hit costs **0 units**, even after a page reload. |
| **In-flight de-duplication** | Identical simultaneous requests share one network call. |
| **Debouncing** | Search results, filter tabs and category chips only fetch once you stop changing them (250–350 ms). Rapid double submits of the same query are ignored. |
| **No search-as-you-type** | Suggestions come from local history and already-loaded titles, so typing never calls the API. |
| **Cheap endpoints first** | The home feed uses the *most popular* chart (1 unit). "Up next" uses a channel's uploads playlist plus the cached chart (≈2 units) instead of search (100). |
| **Explicit paging for searches** | Chart feeds auto-load on scroll; search feeds use a "Load more" button so you never burn 100 units by scrolling. |
| **Quota meter** (`src/api/quota.js`) | Estimates today's usage (shown in the account menu) and, when Google answers `quotaExceeded`, stops calling the API until the next Pacific day. |
| **Stale-on-error** | If the network or API fails, an expired cached response is served instead of an error. |
| **Graceful fallback** | No key, bad key or exhausted quota → the demo catalogue with an explanatory notice. |

Rough costs: opening the home page ≈ 2 units · opening a video ≈ 4 units · clicking a search-based category chip or running a search = 100 units (then free for an hour). That's about **100 fresh searches per day**.

---

## Features

- **Home** with 18 category chips, skeleton loading, infinite scroll
- **Watch page**: real YouTube playback via the official embed, theater mode, autoplay-next, like/dislike, subscribe, save to Watch later, share (copy link), expandable description, real comments (plus your own comments and replies)
- **Search** with filters (All / Videos / Channels / Live), channel cards, "Load more", recent-search history
- **Channel pages** with banner, Home / Videos / About tabs, sorting, uploads paging
- **Trending** tabs (Now, Music, Movies, News, Live, Podcasts), **Subscriptions** feed, **Library**, **History**, **Watch later**, **Liked videos**
- **Shorts**: a vertical, snap-scrolling feed inside a physical phone frame, playing real YouTube Shorts (one live player at a time, sound toggle, auto-loads more as you scroll). Falls back to demo Shorts without a key
- Night mode, collapsible sidebar, mobile bottom-nav, notifications panel, toasts
- Everything you do (subscriptions, likes, history, theme) persists in `localStorage`
- Demo player (for the built-in catalogue): scrubber, LCD time read-out, rotary volume knob, playback speed, fullscreen, on-screen display

### Keyboard shortcuts

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `/` | Focus search | `f` | Fullscreen (demo player) |
| `k` / `Space` | Play / pause (demo player) | `m` | Mute (demo player) |
| `j` / `l` | Back / forward 10 s | `t` | Theater mode |
| `←` / `→` | Back / forward 5 s | `0`–`9` | Jump to 0–90 % |

(The embedded YouTube player has its own shortcuts, which apply once it has focus.)

---

## Personalised feed ("Tuned to you")

The Home feed learns from what you search most, entirely on your device (localStorage, nothing is sent anywhere).

- **Frequent + recent searches win.** Every search counts 1 point that halves every 7 days. "nollywood movies" and "movies nollywood" are the same topic. A topic you search often this week outranks one you searched once last month, and old one-offs fade out.
- **Softer signals:** words in videos you liked or watched, and channels you subscribe to.
- **How it shows up:** the top two topics are searched on YouTube and blended into the first page of the *All* feed (two matching videos, then one general pick, never three from the same channel in a row). Later pages append unchanged so scrolling never jumps.
- **Quota cost:** at most 2 searches (about 200 units) per hour, cached; skipped entirely once 6,000 units are used for the day, after which the feed is only re-ranked. Demo mode re-ranks the built-in catalogue the same way.
- **Always on:** there is no switch. The feed is always based on your searches; clearing or removing recent searches only tidies the list in the search box - the feed keeps your interests (they fade on their own as searches get older). The search box also suggests your own frequent searches first.

Code: `src/utils/interests.js` (profile + ranking), `fetchPersonalized` in `src/api/service.js`.

**Hover preview:** resting on a video card for ~0.7s plays a muted preview inside it (embed iframe, no API quota; demo videos use their mp4). One at a time, desktop/hover devices only, not for live streams.

## Playlists, watch page and search extras

- **Playlists:** "Save" on any video (or "Save to playlist" in a card's menu) opens a dialog with Watch later and your playlists, plus "New playlist". Playlists live in Library and the sidebar; each has a page to rename, reorder, remove videos, delete, and **Play all**. Watching with a playlist shows a queue panel, plays the next video when one ends, and supports Previous/Next (Shift+N / Shift+P).
- **Mini player:** when the video scrolls out of view it floats into a corner window (same iframe, playback never restarts). Closing it pauses.
- **Chapters:** read from the description (lines like `0:00 Intro`, 3+ entries starting at 0:00), highlighted as you watch, click to seek. Timestamps and #hashtags in descriptions are clickable.
- **Transcript:** YouTube only hands captions to signed-in (OAuth) apps, so NeuTube can't show real captions. "Show transcript" shows the timestamped outline from the description and links to the full transcript on YouTube.
- **Player controls and shortcuts:** play/pause, ±10s, speed 0.5x-2x (sent to the embed through the IFrame API). Keys: K/Space, J/L, arrows, M, F, T, `<` `>`, 0-9, `?` for the full list. Click outside the video first - while the video has focus, YouTube's own player handles the keys. Video quality can't be forced from outside the iframe, so YouTube picks it.
- **Search filters:** upload date, duration and sort (relevance / date / views / rating) alongside the type chips. They live in the URL, so a filtered search can be shared. Date and duration apply to videos only. Each distinct filter combination is one cached 100-unit search.
- **Hashtags:** `#tag` links search for that tag.
- **Explore:** Trending has Gaming, Sports and Learning (YouTube category charts).
- **Shorts personalisation:** the Shorts feed weaves in Shorts for your top search topics (2 of yours, then 1 general), under the same quota budget as the Home feed.

## Installable app, queue and alerts

- **PWA:** NeuTube is installable (manifest, icons, maskable icon, shortcuts) with a service worker that caches the app shell, build files and thumbnails, so it opens offline and shows an offline banner. The account menu has "Install NeuTube" when your browser supports it (on iPhone: Share, then Add to Home Screen). The worker never caches YouTube API calls or the player.
- **Queue:** "Add to queue" / "Play next" in any video's menu. The queue panel sits above Up next on the watch page; a queued video starts when the current one ends (after the playlist, if any), and playing it removes it from the queue.
- **Notifications:** the bell shows real new uploads (last 14 days) from the YouTube channels you subscribe to - about 1 quota unit per channel, cached 30 minutes, up to 15 channels, and skipped when the daily quota is mostly spent. Demo notifications appear only when there is no API key.
- **Captions:** the CC button reloads the player at the same moment with captions on (YouTube's embed has no reliable runtime switch). The choice is remembered.
- **Picture-in-picture:** Chrome/Edge open the real player in a floating window (Document Picture-in-Picture); demo videos use the browser's native PiP. Other browsers hide the button.
- **Blocked videos:** if the owner disallows embedding (YouTube errors 101/150) or the video is gone (100), the player shows a clear message with a "Watch on YouTube" button.
- **Comments:** sort by Top, Newest or Most liked.
- **Accessibility and speed:** pages load on demand (smaller first load), focus moves to the page after navigation with a screen-reader announcement, the Save dialog traps and restores focus, and reduced-motion is respected.

## Mobile

Checked from 320px phones to desktop. On phones: search collapses to an icon that opens a full-width search bar (with suggestions); Shorts go full-screen with the controls floating over the video; Notifications and the account menu open as full-width sheets; the Save dialog is a bottom sheet; history, liked, watch-later and playlist rows are compact (thumbnail left, text right); Library shelves are two across; filters stack into two columns; the mini-player sits above the bottom bar; hover previews are off on touch screens.

## Design system

Colours (used wherever a project colour isn't specified): **deep red `#B3171F`**, **deep yellow `#E3A400`**, **deep black `#0B0B10`**, **deep blue `#12388F`**, **dark green `#0F5A3A`**, on warm cream "paper" (light) or deep navy (night).

- **Neubrutalism**: 3 px black borders, hard offset shadows with no blur, flat saturated colour, heavy Space Grotesk type, stark layouts, yellow highlighter underlines.
- **Skeuomorphism**: glossy bevelled keycaps that physically depress, brushed-metal control panels, glass reflections over screens, screws on bezels, recessed input wells, LED indicators, a green LCD, LED-segment quota gauge, a metal rotary knob and lever-style switches.

All tokens live in `src/styles/tokens.css`.

---

## Project structure

```
src/
├─ api/            YouTube Data API layer
│  ├─ config.js      env vars (key, region)
│  ├─ client.js      fetch wrapper: cache, de-dupe, quota, errors
│  ├─ cache.js       memory + localStorage cache with TTL and pruning
│  ├─ quota.js       daily unit counter + "blocked" flag
│  ├─ normalize.js   API items → app video/channel/comment shapes
│  ├─ service.js     fetchPopular, searchAll, fetchChannel, fetchUploads, fetchComments…
│  └─ hooks.js       usePaged, useAsync, useVideo
├─ data/           demo catalogue + runtime registry of fetched videos/channels
├─ components/     Header, Sidebar, VideoCard/Row, Player, YouTubePlayer, Comments, Knob…
├─ pages/          Home, Watch, Results, Channel, Shorts, Trending, Library…
├─ store/          reducer-based global state (persisted) + toast provider
├─ styles/         tokens, base, layout, video, watch, pages, youtube CSS
└─ utils/          formatting, hooks, seeded random
```

---

## Deploying

Any static host works (Vercel, Netlify, Cloudflare Pages, GitHub Pages).

1. Set `VITE_YOUTUBE_API_KEY` (and optionally `VITE_YOUTUBE_REGION`) in the host's environment-variable settings. Don't commit `.env`.
2. Build command `npm run build`, output directory `dist`.
3. Add your production domain to the key's HTTP-referrer restrictions.
4. Single-page-app routing: configure a fallback to `index.html` (Vercel/Netlify/Cloudflare Pages do this with a rewrite rule). For GitHub Pages sub-paths, build with `vite build --base=/your-repo/`.

---

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| "Demo mode" notice | `VITE_YOUTUBE_API_KEY` is empty or malformed. Edit `.env` and restart the dev server. |
| "YouTube rejected the API key" · `keyInvalid` | Key is wrong or deleted. Create a new one. |
| · `accessNotConfigured` / `SERVICE_DISABLED` | Enable **YouTube Data API v3** for the key's project. |
| · `ipRefererBlocked` / `API_KEY_HTTP_REFERRER_BLOCKED` | Add your origin (e.g. `http://localhost:5173/*`) to the key's referrer restrictions. |
| "Daily YouTube quota used up" | You've spent the 10,000 units. It resets at midnight Pacific Time (about 08:00 in Lagos). Request more quota in the Cloud Console if needed. |
| Video shows "Video unavailable" inside the player | The owner disabled embedding, or it's region/age-restricted. Use **Open on YouTube**. |
| Comments say "turned off" | The uploader disabled comments (API reason `commentsDisabled`). |
| Subscriber count shows "Subscribers hidden" | The channel hides it; the API respects that. |

To reset local data (cache, quota counter, history…), clear this site's storage in your browser's dev tools.

---

## Notes & limitations

- The Data API doesn't expose a "related videos" feed (removed in 2023), a Shorts feed, or verification badges, so those are approximated. Shorts are found by searching `#shorts` and keeping videos of 3 minutes or less, so an occasional short horizontal clip can slip in. Each Shorts page costs one 100-unit search (cached for an hour, auto-loading stops at about 80 Shorts).
- Likes, subscriptions and comments you post are stored locally, not on YouTube. Writing to YouTube would need OAuth.
- Demo-catalogue videos stream open-licence sample clips (Blender Foundation films from Google's sample bucket) as stand-ins.
- Use of YouTube data is subject to the [YouTube API Services Terms of Service](https://developers.google.com/youtube/terms/api-services-terms-of-service).

## More features

- **Continue watching** – how far you got in each video is remembered on your device (`neotube:progress`). Partly watched videos show a red progress bar on their thumbnail and appear in a "Continue watching" row on Home; opening one resumes where you stopped (finished videos, 95%+, are cleared).
- **Subscriptions** – start empty for new visitors. Subscribe on any real channel page; the feed is built from the latest uploads of up to 12 subscribed channels.
- **Settings** (`/settings`) – start playing automatically, autoplay next, default speed, captions, region for Trending, theme, and reset of "Not interested" choices.
- **Share at a time** – the Share dialog has "Start at 2:35"; links look like `/watch?v=ID&t=155`.
- **Channel pages** – Home, Videos (Latest / Popular – Popular asks YouTube for the most-viewed, ~100 quota units, cached), Shorts, Playlists (opens on YouTube) and About.
- **Not interested** teaches the feed: the video is hidden and its channel and title topics are ranked lower. Press `/` or `Ctrl+K` to search.
- **Your videos** (`/uploads`) – add your own video files (kept in the browser's IndexedDB, never uploaded), play, rename, download and delete them. The Download button on YouTube videos opens them on YouTube instead (YouTube's terms don't allow downloading its videos).
- **Your activity** (`/activity`) – watch time for the last 7 days, all-time total and most-watched channels, calculated on-device.
- **Sleep timer** on the watch page pauses playback after 15–60 minutes.
- **Backup / restore** (Settings → Your data) exports subscriptions, playlists, history, preferences and progress to one JSON file and restores it on any device.

## SEO & Google Search Console

- `public/robots.txt`, a build-generated `sitemap.xml` (fresh `lastmod` each deploy), favicon (`.ico` + 48px PNG), canonical URLs, Open Graph/Twitter tags and JSON-LD (`WebSite` with sitelinks search box, `WebApplication`; `VideoObject` on real YouTube watch pages) are included. Personal pages (library, history, settings, uploads, activity…) are `noindex`.
- **Verify the site in Google Search Console:** add the property, choose *HTML tag*, copy the `content="…"` value and set it in Vercel as `VITE_GSC_VERIFICATION` (then redeploy). The tag is added to `<head>` automatically. For Bing use `VITE_BING_VERIFICATION`. Then submit `https://YOUR-SITE/sitemap.xml` under *Sitemaps*.
- Using a custom domain? Set `VITE_SITE_URL=https://your-domain.com` so the sitemap, canonicals and structured data follow it.
- This is a client-rendered app: Google runs the JavaScript to read titles and descriptions, but individual video pages are only discovered through links, not the sitemap.
