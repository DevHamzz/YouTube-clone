<div align="center">

# NeuTube

**A bold, tactile video app — neubrutalism meets skeuomorphism.**
Real YouTube playback, personalised feeds, Shorts, playlists and an installable PWA, built with React and Vite.

![React 19](https://img.shields.io/badge/React-19-12388F?style=for-the-badge&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-E3A400?style=for-the-badge&logo=vite&logoColor=0B0B10)
![PWA](https://img.shields.io/badge/PWA-installable-0F5A3A?style=for-the-badge)
![Mobile first](https://img.shields.io/badge/Responsive-320px%20%E2%86%92%204K-B3171F?style=for-the-badge)

[**Live demo**](https://devhamz-youtube.vercel.app/) · [Quick start](#quick-start) · [Features](#features) · [Deploy](#deploying)

<img src="docs/screenshots/home.png" alt="NeuTube home feed in light mode" width="920" />

</div>

> NeuTube is an independent learning project. It is not affiliated with or endorsed by YouTube or Google.

<!-- Renamed from NeoTube. Browser storage keys still start with `neotube:` so existing users keep their history, playlists and cache. -->

## Overview

NeuTube began as a plain HTML/CSS/JS exercise ([DevHamzz/YouTube-clone](https://github.com/DevHamzz/YouTube-clone)) and was rebuilt as a full single-page app. It plays **real YouTube videos** through the official `<iframe>` embed and loads feeds, search, channels and comments from the **YouTube Data API v3**, with caching and debouncing so the free daily quota lasts. Everything personal (subscriptions, playlists, history, settings) stays in the browser; there is no server and no account.

## Screenshots

| Watch page | Shorts |
| :---: | :---: |
| <img src="docs/screenshots/watch.png" alt="Watch page with the custom player" width="460" /> | <img src="docs/screenshots/shorts.png" alt="Shorts feed" width="460" /> |
| Custom player: seek bar, ±10 s, speed, volume knob, captions, PiP, theatre, full screen | Vertical Shorts feed, personalised to your searches |

| Channel | Search |
| :---: | :---: |
| <img src="docs/screenshots/channel.png" alt="Channel page" width="460" /> | <img src="docs/screenshots/search.png" alt="Search results with filters" width="460" /> |
| Videos, Shorts, Playlists and About tabs; sort by Latest or Popular | Filters for type, date, duration and sort, kept in the URL |

| Library | Activity |
| :---: | :---: |
| <img src="docs/screenshots/library.png" alt="Library with playlists" width="460" /> | <img src="docs/screenshots/activity.png" alt="Watch-time activity page" width="460" /> |
| Playlists, history, watch later and liked videos | Watch time per day and most-watched channels, calculated on your device |

| Settings | Night mode |
| :---: | :---: |
| <img src="docs/screenshots/settings.png" alt="Settings page" width="460" /> | <img src="docs/screenshots/night.png" alt="Night mode home feed" width="460" /> |
| Playback, region, theme, backup and restore | Deep-navy theme with the same tactile controls |

> The screenshots here use the built-in demo catalogue. To refresh them with **real YouTube videos** from your own deployed site, run `npm i -D playwright && npx playwright install chromium`, then `npm run screenshots` (optionally `npm run screenshots -- http://localhost:5173`). It rewrites every image in `docs/screenshots/`.

### On phones

Checked from 320 px phones up to desktop: collapsible search, full-screen Shorts, bottom navigation, sheet-style popovers and compact list rows.

<img src="docs/screenshots/mobile.png" alt="NeuTube on a phone: home, watch, Shorts, channel, library and settings" width="920" />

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
VITE_YOUTUBE_REGION=NG      # default region for "most popular" charts (ISO 3166-1 alpha-2)
```

Restart `npm run dev` after editing `.env`; Vite only reads it at start-up.

**No key?** The app still works in **demo mode** with its built-in catalogue (51 videos, 24 channels, 10 Shorts) and a small dismissible notice. The same fallback applies automatically if the key is rejected or the daily quota runs out. Add `?debug` to the URL to see the technical reason.

### Scripts

| Command           | What it does                         |
| ----------------- | ------------------------------------ |
| `npm run dev`     | Dev server with hot reload           |
| `npm run build`   | Production build into `dist/`        |
| `npm run preview` | Serve the production build locally   |

### Environment variables

| Variable | Purpose |
| --- | --- |
| `VITE_YOUTUBE_API_KEY` | YouTube Data API v3 key (browser-side, restrict it by referrer) |
| `VITE_YOUTUBE_REGION` | Default region for charts; users can change it in Settings |
| `VITE_SITE_URL` | Public site URL for the sitemap, canonical links and structured data |
| `VITE_GSC_VERIFICATION` | Google Search Console HTML-tag token (optional) |
| `VITE_BING_VERIFICATION` | Bing Webmaster token (optional) |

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

---

## Features

### Watching
- **Custom player** around the official embed: YouTube's own controls are switched off and replaced by NeuTube's seek bar, play/pause, ±10 s, speed (0.5×–2×), volume knob and mute, captions, picture-in-picture, theatre and full screen. Clicking the video plays or pauses it; double-click goes full screen. YouTube's own title bar, logo and pause overlay remain: they are part of the embed and can't be removed.
- **Resume and "Continue watching":** progress is stored on your device, shown as a red bar on thumbnails and as a row on Home; opening a video picks up where you stopped.
- **Share at a time:** the Share dialog has "Start at 2:35"; links look like `/watch?v=ID&t=155`.
- **Chapters and timestamps** from the description (clickable), a mini player that floats when you scroll away, an honest "Show transcript" outline, comments sorted by Top / Newest / Most liked, a **sleep timer** and keyboard shortcuts.
- **Playlists and queue:** Save to playlist, Play all, reorder, Add to queue / Play next, Previous/Next (`Shift+N` / `Shift+P`).
- **Blocked videos** (embedding disabled) show a clear message with a Watch on YouTube button.

### Discovering
- **Personalised Home and Shorts** learn from what you search (recent and frequent searches win, old ones fade over 7 days), all on-device. **Not interested** hides a video and ranks its channel and topics lower.
- **Search** with type, date, duration and sort filters, `#hashtag` search, suggestions from your own history. Press `/` or `Ctrl+K` anywhere to search.
- **Trending** (Now, Music, Gaming, Sports, Learning, Movies, News, Live, Podcasts) for your chosen region.
- **Channels:** Home, Videos (Latest / Popular), Shorts, Playlists and About.
- **Subscriptions** start empty; the feed is built from the latest uploads of up to 12 real channels you follow. The bell shows real new uploads.

### Yours
- **Your videos:** add video files from your device (kept in the browser's IndexedDB, never uploaded), play, rename, download and delete them. For YouTube videos the Download button opens them on YouTube, because YouTube's terms don't allow downloading its videos.
- **Your activity:** watch time per day and most-watched channels, calculated on-device.
- **Settings:** autostart, autoplay next, default speed, captions, region, theme, reset "Not interested".
- **Backup and restore:** export subscriptions, playlists, history, preferences and progress to one JSON file and restore it on another device.

### Platform
- **Installable PWA** with offline app shell and offline banner (iPhone: Share, then Add to Home Screen).
- **Accessible and fast:** lazy-loaded routes, focus management with announcements, trapped focus in dialogs, reduced-motion support.
- **SEO ready:** sitemap, robots, canonical URLs, Open Graph / Twitter cards, JSON-LD (`WebSite`, `WebApplication`, `VideoObject`), Search Console verification (see below).

### Keyboard shortcuts

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `/` or `Ctrl+K` | Search | `m` | Mute |
| `k` / `Space` | Play / pause | `f` | Full screen |
| `j` / `l` | Back / forward 10 s | `t` | Theatre mode |
| `←` / `→` | Back / forward 5 s | `0`–`9` | Jump to 0–90 % |
| `<` / `>` | Slower / faster | `?` | All shortcuts |

---

## Design system

Colours (used wherever a project colour isn't specified): **deep red `#B3171F`**, **deep yellow `#E3A400`**, **deep black `#0B0B10`**, **deep blue `#12388F`**, **dark green `#0F5A3A`**, on warm cream "paper" (light) or deep navy (night).

- **Neubrutalism:** 3 px black borders, hard offset shadows, flat saturated colour, heavy Space Grotesk type, highlighter underlines.
- **Skeuomorphism:** glossy keycaps that depress, brushed-metal panels, glass reflections, screws on bezels, recessed inputs, LED indicators, a green LCD, a metal rotary knob and lever switches.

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

## SEO and Google Search Console

- Included: `public/robots.txt`, a build-generated `sitemap.xml` (fresh `lastmod` every deploy), favicon (`.ico` + 48 px PNG), canonical URLs, Open Graph / Twitter tags and JSON-LD. Personal pages (library, history, settings, uploads, activity…) are `noindex`.
- **Verify in Google Search Console:** add the property, choose *HTML tag*, copy the `content="…"` value and set it in Vercel as `VITE_GSC_VERIFICATION`, then redeploy. The tag is added to `<head>` automatically. For Bing use `VITE_BING_VERIFICATION`. Then submit `https://YOUR-SITE/sitemap.xml` under *Sitemaps*.
- On a custom domain set `VITE_SITE_URL=https://your-domain.com`.
- The app renders in the browser: Google runs the JavaScript to read titles and descriptions, but individual video pages are found through links rather than the sitemap.

---

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| "Demo mode" / "Showing sample videos" notice | `VITE_YOUTUBE_API_KEY` is empty or malformed. Edit `.env` and restart the dev server. |
| Sample videos and the key is rejected (add `?debug` to the URL) · `keyInvalid` | Key is wrong or deleted. Create a new one. |
| · `accessNotConfigured` / `SERVICE_DISABLED` | Enable **YouTube Data API v3** for the key's project. |
| · `ipRefererBlocked` / `API_KEY_HTTP_REFERRER_BLOCKED` | Add your origin (e.g. `http://localhost:5173/*`) to the key's referrer restrictions. |
| "Daily limit reached" | You've spent the 10,000 units. It resets at midnight Pacific Time (about 08:00 in Lagos). Request more quota in the Cloud Console if needed. |
| Video shows "Video unavailable" inside the player | The owner disabled embedding, or it's region/age-restricted. Use **Open on YouTube**. |
| Comments say "turned off" | The uploader disabled comments (API reason `commentsDisabled`). |
| Subscriber count shows "Subscribers hidden" | The channel hides it; the API respects that. |

To reset local data (cache, quota counter, history…), clear this site's storage in your browser's dev tools.

---

---

## Notes and limitations

- The Data API doesn't expose a "related videos" feed (removed in 2023), a Shorts feed or verification badges, so those are approximated. Shorts are found by searching `#shorts` and keeping videos of 3 minutes or less; each Shorts page costs one 100-unit search (cached for an hour).
- Likes, subscriptions and comments you post are stored locally, not on YouTube. Writing to YouTube would need OAuth.
- YouTube's embed always shows its own title bar, logo and pause overlay; hiding them would break YouTube's branding rules. Video quality is chosen by YouTube.
- Transcripts and caption text need OAuth, so NeuTube shows the description's timestamped outline instead.
- Demo-catalogue videos play short original sample clips shipped in `public/demo`, so demo mode works offline.
- Use of YouTube data is subject to the [YouTube API Services Terms of Service](https://developers.google.com/youtube/terms/api-services-terms-of-service).

## Credits

Icons by [Lucide](https://lucide.dev). Fonts: Space Grotesk and Inter.
