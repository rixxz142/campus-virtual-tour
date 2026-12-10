import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    // GitHub Pages serves the site from /<repo>/; the deploy workflow sets VITE_BASE
    base: env.VITE_BASE || '/',
    plugins: [react()],
    server: {
      port: Number(env.VITE_PORT) || 5173,
      // lets a Cloudflare quick tunnel (cloudflared tunnel --url http://localhost:5173) reach the dev server
      allowedHosts: ['.trycloudflare.com'],
      proxy: {
        '/api': env.VITE_API_PROXY_TARGET || 'http://localhost:3371',
      },
    },
  };
});
