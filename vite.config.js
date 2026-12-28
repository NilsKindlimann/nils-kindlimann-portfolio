// Im Dev-Modus leitet Vite /api an den Node-Server weiter (npm run dev:api).
import { defineConfig } from 'vite';

// main.js kommt erst nach der Sprachwahl dran (src/boot.js). Damit die Wahl trotzdem nichts kostet, lädt der Browser die
// Dateien schon vorher: modulepreload holt und übersetzt sie, führt sie aber nicht aus.
const preloadMain = {
  name: 'preload-main',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      if (!bundle) return undefined; // Dev
      const chunks = Object.values(bundle).filter((c) => c.type === 'chunk');
      const main = chunks.find((c) => c.isDynamicEntry && c.facadeModuleId?.endsWith('/src/main.js'));
      if (!main) throw new Error('main.js fehlt im Build');
      const js = new Set([main.fileName]);
      for (const f of js) for (const i of bundle[f]?.imports ?? []) js.add(i);
      const css = [...js].flatMap((f) => [...(bundle[f]?.viteMetadata?.importedCss ?? [])]);
      const tag = (attrs) => ({ tag: 'link', attrs: { ...attrs, crossorigin: true }, injectTo: 'head' });
      return [
        ...[...js].filter((f) => !html.includes(`/${f}"`)).map((f) => tag({ rel: 'modulepreload', href: `/${f}` })),
        ...css.filter((f) => !html.includes(`/${f}"`)).map((f) => tag({ rel: 'preload', as: 'style', href: `/${f}` })),
      ];
    },
  },
};

export default defineConfig({
  plugins: [preloadMain],
  server: {
    proxy: { '/api': 'http://localhost:3000' },
  },
});
