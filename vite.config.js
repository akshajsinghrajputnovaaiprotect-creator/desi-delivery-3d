import { defineConfig } from 'vite';

// base './' keeps asset paths working inside the Capacitor WebView.
export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: 3000,
    // Preview hostnames come from the host environment, never hard-coded.
    allowedHosts: (process.env.PREVIEW_HOSTS || '').split(',').filter(Boolean)
  },
  build: { target: 'es2019', outDir: 'dist', assetsInlineLimit: 0 }
});
