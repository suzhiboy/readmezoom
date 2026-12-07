import { defineConfig, loadEnv } from 'vite'
import { prepareOcrAssets } from './scripts/prepare-ocr-assets.mjs'

export default defineConfig(({ mode }) => {
  prepareOcrAssets()
  const { VITE_PUBLIC_EDITOR_URL } = loadEnv(mode, process.cwd())
  const homepage = new URL(VITE_PUBLIC_EDITOR_URL || 'https://suzhiboy.github.io/readmezoom/')
  homepage.pathname = homepage.pathname.replace(/\/*$/, '/')
  const shareCard = new URL('share-card.png', homepage).href
  const title = 'ReadmeZoom — Animated tours for your GitHub README'
  const description = 'Turn up to four screenshots into an animated tour for your GitHub README. Free, open source, and entirely in your browser.'
  return {
    base: './',
    define: mode === 'desktop' ? {
      'import.meta.env.VITE_PUBLIC_EDITOR_URL': JSON.stringify(homepage.href),
    } : undefined,
    plugins: [{
      name: 'share-preview',
      transformIndexHtml() {
        const openGraph = {
          'og:type': 'website',
          'og:url': homepage.href,
          'og:title': title,
          'og:description': description,
          'og:image': shareCard,
          'og:image:alt': 'ReadmeZoom editor with three focus points on an example dashboard.',
          'og:image:width': '1200',
          'og:image:height': '630',
        }
        return [
          ...Object.entries(openGraph).map(([property, content]) => ({ tag: 'meta', attrs: { property, content } })),
          ...Object.entries({
            'twitter:card': 'summary_large_image',
            'twitter:title': title,
            'twitter:description': description,
            'twitter:image': shareCard,
            'twitter:image:alt': openGraph['og:image:alt'],
          }).map(([name, content]) => ({ tag: 'meta', attrs: { name, content } })),
        ]
      },
    }],
  }
})
