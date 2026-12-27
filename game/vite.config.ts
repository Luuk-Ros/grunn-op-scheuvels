import { defineConfig, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import site from './site.json' with { type: 'json' };

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** The name, and the preview that a shared link shows (site.json). The picture is public/og.jpg. */
function linkPreview(): Plugin {
  // Previews need full addresses, so the picture is only announced once the address is known.
  const url = (process.env.SITE_URL || site.url).replace(/\/$/, '');
  const meta = (key: string, content: string) => ({ tag: 'meta', attrs: { [key.startsWith('og:') ? 'property' : 'name']: key, content }, injectTo: 'head' as const });
  return { name: 'link-preview', transformIndexHtml: (html) => ({
    html: html.replaceAll('%TITLE%', site.title),
    tags: [
      ...(url ? [{ tag: 'link', attrs: { rel: 'canonical', href: `${url}/` }, injectTo: 'head' as const }] : []),
      meta('description', site.description), meta('og:type', 'website'), meta('og:title', site.title), meta('og:description', site.description),
      ...(url ? [meta('og:url', `${url}/`), meta('og:image', `${url}/og.jpg`), meta('og:image:width', '1200'), meta('og:image:height', '630'), meta('twitter:card', 'summary_large_image')] : []),
    ],
  }) };
}

export default defineConfig({
  plugins: [linkPreview()],
  base: './',
  // look/ and landmarks/ live next to game/ and share this three.js.
  resolve: { alias: [
    { find: /^three\/addons\/(.*)/, replacement: here('./node_modules/three/examples/jsm') + '/$1' },
    { find: /^three$/, replacement: here('./node_modules/three/build/three.module.js') },
  ], dedupe: ['three'] },
  server: { fs: { allow: ['..'] } },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
