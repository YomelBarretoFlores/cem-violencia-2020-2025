// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  integrations: [react()],

  vite: {
    plugins: [tailwindcss()],
    // The aggression forms cube (~640 kB raw, ~140 kB gzipped) is data loaded on demand.
    build: { chunkSizeWarningLimit: 700 },
  }
});