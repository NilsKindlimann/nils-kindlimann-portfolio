// Im Dev-Modus leitet Vite /api an den Node-Server weiter (npm run dev:api).
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    proxy: { '/api': 'http://localhost:3000' },
  },
});
