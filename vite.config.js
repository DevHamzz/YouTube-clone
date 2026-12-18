import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Public address of the site. Set VITE_SITE_URL if you move to a custom domain.
const DEFAULT_SITE = 'https://devhamz-youtube.vercel.app'

const PAGES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/shorts', changefreq: 'daily', priority: '0.8' },
  { path: '/trending', changefreq: 'daily', priority: '0.8' },
  { path: '/trending?tab=Music', changefreq: 'daily', priority: '0.6' },
  { path: '/trending?tab=Gaming', changefreq: 'daily', priority: '0.6' },
  { path: '/trending?tab=Sports', changefreq: 'daily', priority: '0.6' },
  { path: '/trending?tab=Learning', changefreq: 'daily', priority: '0.6' },
]

// SEO plumbing generated at build time:
//  • sitemap.xml  (fresh <lastmod> on every deploy)
//  • robots.txt   (Sitemap line follows VITE_SITE_URL)
//  • Search Console / Bing verification tags, only when their env vars are set
//  • canonical + og:url + JSON-LD use the same site URL
function seo(env) {
  const site = (env.VITE_SITE_URL || DEFAULT_SITE).replace(/\/+$/, '')
  const gsc = env.VITE_GSC_VERIFICATION
  const bing = env.VITE_BING_VERIFICATION
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  return {
    name: 'neutube-seo',
    transformIndexHtml(html) {
      const tags = []
      if (gsc) tags.push({ tag: 'meta', attrs: { name: 'google-site-verification', content: gsc }, injectTo: 'head-prepend' })
      if (bing) tags.push({ tag: 'meta', attrs: { name: 'msvalidate.01', content: bing }, injectTo: 'head-prepend' })
      return { html: html.replaceAll(DEFAULT_SITE, site), tags }
    },
    generateBundle() {
      const day = new Date().toISOString().slice(0, 10)
      const urls = PAGES.map(
        (p) =>
          `  <url>\n    <loc>${esc(site + p.path)}</loc>\n    <lastmod>${day}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`,
      ).join('\n')
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      })
    },
    closeBundle() {
      // keep robots.txt's Sitemap line in sync with a custom domain
      if (site === DEFAULT_SITE) return
      import('node:fs').then(({ readFileSync, writeFileSync, existsSync }) => {
        const f = 'dist/robots.txt'
        if (existsSync(f)) writeFileSync(f, readFileSync(f, 'utf8').replaceAll(DEFAULT_SITE, site))
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), seo(env)],
    server: { port: 5173 },
  }
})
